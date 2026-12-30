import { describe, expect, it } from "vitest";
import {
  applyStageQuestion, readStageQuestionLayout,
  activityReviewRows, activitySummaryProblem, type ActivitySummary,
  applyActivityBoard, readActivityBoard, createWebCustomPage, defaultWebPlayerLayout, type PhoneShortcut,
  applyBranchInvestigation, readBranchInvestigation, applyTestimonyChoiceBindings, applyTestimonyChoiceDisplay, readTestimonyChoiceBindings, readTestimonyChoiceDisplay, visibleTestimonyNote, applyWebPlayerAppearance, createProjectTemplate, defaultGameplayRegions, defaultInvestigationWindow, defaultItemBookWindow,
  defaultTestimonyWindow, DEFAULT_WEB_PLAYER_APPEARANCE,
  canPlaceItemTile, defaultItemTileProfile, defaultWebPlayerSkin, gameplayButtonRegion, gameplayControlLook, gameplayProfile,
  gameplayWindowLayout, gameplayWindowRegions, isWebGameplayLayouts, orderedItemTiles, partitionItemTileBoard, testimonyOptionAction, testimonyShortcuts,
  loadProject, readWebPlayerAppearance, remapWebPlayerSkinReferences, saveProject, webPlayerSkinImageReferences,
  defaultWebLayoutMotionCue, defaultFieldLayers, fitFieldLayer, visibleFieldLayer,
} from "./index";

describe("gameplay layout profiles", () => {
  it("keeps the stage question command on its authored option across saving and reordering", () => {
    const template = createProjectTemplate("推理提问", "88888888-7777-4000-8000-111111111111");
    const sceneId = template.manifest.entrySceneId!;
    const scope = {sceneId, choiceId:"deduce"};
    const choice = {kind:"choice", id:scope.choiceId, prompt:"哪份记录在先？", options:[
      {id:"review", label:"查看记录", targetSceneId:sceneId}, {id:"arrival", label:"进站记录", targetSceneId:sceneId},
    ]};
    const project = {...template, scripts:{...template.scripts, [sceneId]:{
      ...template.scripts[sceneId]!, statements:[choice], preservedFields:{stageQuestions:{deduce:""}, other:true},
    }}};
    expect(readStageQuestionLayout(project, scope)).toEqual({speaker:""});
    const call={answer:"review",decline:"arrival",accent:"#265758",compact:true,openOnRing:true,brief:"选择是否接听。"} as const;
    const withCall=loadProject(saveProject(applyStageQuestion(project,scope,"",{speaker:"",call})));
    expect(readStageQuestionLayout(withCall,scope)?.call).toEqual(call);
    expect(()=>applyStageQuestion(project,scope,"",{speaker:"",call:{...call,brief:"字".repeat(49)}})).toThrow();

    const layout = {speaker:"", align:"left", frame:"subtitle", command:"review", shortcut:"r"} as const;
    const reopened = loadProject(saveProject(applyStageQuestion(project, scope, "", layout)));
    const withOptions = (options:typeof choice.options) => ({...reopened, scripts:{...reopened.scripts,
      [sceneId]:{...reopened.scripts[sceneId]!, statements:[{...choice, options}]},
    }});
    expect(readStageQuestionLayout(withOptions([...choice.options].reverse()), scope)).toEqual(layout);
    const removed = withOptions(choice.options.slice(1));
    expect(readStageQuestionLayout(removed, scope)).toEqual({speaker:"", align:"left", frame:"subtitle"});
    expect(() => applyStageQuestion(removed, scope, "", layout)).toThrow(/至少保留一个答案/);
    expect(applyStageQuestion(reopened, scope, undefined).scripts[sceneId]?.preservedFields).toEqual({other:true});
  });
  it("round-trips phone shortcuts in order and rejects unsafe or duplicate targets", () => {
    const template = createProjectTemplate("站区地图", "88888888-7777-4000-8000-111111111111");
    const sceneId = template.manifest.entrySceneId!;
    const scope = {sceneId, choiceId:"station"};
    const options = ["kiosk","wait","back"].map(id=>({id,label:id,targetSceneId:sceneId}));
    const pages = [createWebCustomPage("page_phone","手机","phone"), createWebCustomPage("page_guide","手册","info")];
    const project = applyWebPlayerAppearance({...template, scripts:{...template.scripts, [sceneId]:{
      ...template.scripts[sceneId]!, statements:[{kind:"choice",id:"station",prompt:"去哪里",options}],
    }}}, {...DEFAULT_WEB_PLAYER_APPEARANCE, skin:{...defaultWebPlayerSkin(),layout:{...defaultWebPlayerLayout(),pages}}});
    const withLinks = (shortcuts:PhoneShortcut[])=>applyActivityBoard(project,scope,{
      layout:"map",day:"",funds:"",currency:"元",startDate:"2026-04-30",back:"back",clockOption:"wait",notes:{},
      pageShortcut:{pageId:"page_phone",agendaLabel:"今日",home:{title:"手机",shortcuts}},
    });
    const shop:PhoneShortcut = {kind:"place",target:"kiosk",label:"商店",icon:"items"};
    const guide:PhoneShortcut = {kind:"page",target:"page_guide",label:"指南",icon:"note"};
    const saved=loadProject(saveProject(withLinks([guide,shop])));
    expect(readActivityBoard(saved,scope)?.pageShortcut?.home?.shortcuts).toEqual([guide,shop]);
    expect(()=>withLinks([shop,shop])).toThrow(/重复/);
    for(const target of ["wait","back","missing"]) expect(()=>withLinks([{...shop,target}])).toThrow(/地点/);
    expect(()=>withLinks([{...guide,target:"page_phone"}])).toThrow(/独立页面/);
  });

  it("keeps authored investigation positions by option identity and can remove the picture", () => {
    const template = createProjectTemplate("现场调查", "88888888-7777-4000-8000-111111111111");
    const sceneId = template.manifest.entrySceneId!;
    const scope = { sceneId, choiceId: "investigate" };
    const choice = { kind: "choice", id: scope.choiceId, prompt: "看看值班室。", options: [
      { id: "ledger", label: "账簿", targetSceneId: sceneId }, { id: "key", label: "钥匙", targetSceneId: sceneId },
      { id: "platform", label: "站台", targetSceneId: sceneId }, { id: "book", label: "证物册", targetSceneId: sceneId },
      { id: "arrival", label: "到站时间", targetSceneId: sceneId }, { id: "show", label: "出示", targetSceneId: sceneId },
    ] };
    const project = { ...template,
      assets: { ...template.assets, assets: [{ assetId: "office", kind: "background", source: { mimeType: "image/png", byteLength: 128 },
        assetIndexMetadata: { inspection: { status: "pass", width: 120, height: 68 } } }] },
      scripts: { ...template.scripts, [sceneId]: { ...template.scripts[sceneId]!, statements: [choice], preservedFields: { other: "保留" } } },
    };
    const value = { image: "office", points: { ledger: { x: 24, y: 68 }, key: { x: 37, y: 31 } },
      routes: ["platform"], directMove:true as const, moveLabel: "前往", evidenceOption: "book" };
    expect(() => applyBranchInvestigation(project, scope, { ...value, image: "missing" })).toThrow(/图片/);
    expect(() => applyBranchInvestigation(project, scope, { ...value, points: { ledger: { x: 101, y: 68 } } })).toThrow(/画面内/);
    expect(() => applyBranchInvestigation(project, scope, { ...value, routes: ["platform", "ledger"] })).toThrow(/只能作为/);
    expect(() => applyBranchInvestigation(project, scope, { ...value, evidenceOption: "platform" })).toThrow(/只能作为/);
    expect(() => applyBranchInvestigation(project, scope, { ...value, routes: ["missing"] })).toThrow(/只能作为/);
    expect(() => applyBranchInvestigation(project, scope, { ...value, moveLabel: "跳\n转" })).toThrow(/单行文字/);
    const saved = loadProject(saveProject(applyBranchInvestigation(project, scope, value)));
    expect(readBranchInvestigation(saved, scope)).toEqual(value);
    const edit = { ...saved, scripts: { ...saved.scripts, [sceneId]: {
      ...saved.scripts[sceneId]!, statements: [{ ...choice, options: choice.options.slice(1, 2) }],
    } } };
    expect(readBranchInvestigation(edit, scope)).toEqual({ image: "office", points: { key: value.points.key } });
    expect(applyBranchInvestigation(saved, scope, undefined).scripts[sceneId]?.preservedFields).toEqual({ other: "保留" });

    const ledger = { ...value.points.ledger, area: {width:21,height:19}, detail: { text: "签字时间是 20:47。", actionLabel: "收录登记簿" } };
    const withDetail = { ...value, presentation: "field" as const, commandView: "ribbon" as const,
      points: { ...value.points, ledger }, routeImages: { platform: "office" } };
    expect(readBranchInvestigation(loadProject(saveProject(applyBranchInvestigation(project, scope, withDetail))), scope))
      .toEqual(withDetail);
    expect(() => applyBranchInvestigation(project, scope, { ...withDetail, routeImages: { platform: "missing" } }))
      .toThrow(/目的地预览图/);
    expect(() => applyBranchInvestigation(project, scope, { ...value, points: {
      ledger: { ...ledger, detail: { ...ledger.detail, text: " " } },
    } })).toThrow(/热点详情/);

    const inventory = { version: 1, menu: true, sources: [], items: [
      { id: "record", stock: "qty_record", limit: 1, image: "", name: "登记簿", detail: "值班室的登记簿" },
      { id: "schedule", stock: "qty_schedule", limit: 1, image: "", name: "列车表", detail: "站台的时刻表" },
    ] };
    const withInventory = { ...project, variables: {
      ...project.variables,
      variables: [{ id: "asked_arrival", name: "问过到站时间", type: "boolean", defaultValue: false, scope: "story" }],
      preservedFields: { sharedInventory: inventory },
    } };
    const progress = { title: "核对前要收集", items: [{ itemId: "record", hint: "值班室" }, { itemId: "schedule", hint: "站台" }] };
    const guidance = { title: "下一步", steps: [
      { optionId: "ledger", text: "查看账簿。", until: { itemId: "record" } },
      { optionId: "arrival", text: "询问到站时间。", until: { variableId: "asked_arrival" } },
      { optionId: "platform", text: "前往站台。" },
    ] };
    const brief = {
      ...value, actionsAbove: true as const, presentation: "stage" as const, guideDock: "commands" as const, progress, guidance, inspectLabel: "查看现场", presentOption: "show",
      points: {
        ...value.points,
        ledger: { ...value.points.ledger, revisit: {
          when: { itemId: "record" }, label: "再看一眼",
          detail: { text: "已经抄下签字时间。", reading: { finish: "return" as const, pages: [] } },
        } },
      },
      topics: { arrival: "asked_arrival" }, talkLabel: "询问值班员",
      actionSlots: {
        desktop: { move: { dock: "below" as const, row: 1, column: 3, columns: 4 } },
        mobile: { move: { dock: "above" as const, row: 1, column: 1, columns: 6 } },
      },
      actionLooks: { present: { normal: { background: "#153b35" }, disabled: { color: "#b8c5b7" } } },
    };
    expect(() => applyBranchInvestigation(withInventory, scope, { ...brief, progress: { ...progress,
      items: [progress.items[0]!, progress.items[0]!] } })).toThrow(/只能添加一次/);
    expect(() => applyBranchInvestigation(withInventory, scope, { ...brief, guidance: { ...guidance,
      steps: [{ optionId: "key", text: "  " }] } })).toThrow(/任务引导/);
    expect(() => applyBranchInvestigation(withInventory, scope, { ...brief, guidance: { ...guidance,
      steps: [guidance.steps[0]!, guidance.steps[0]!] } })).toThrow(/只能引导一次/);
    expect(() => applyBranchInvestigation(withInventory, scope, { ...brief, presentOption: "arrival" })).toThrow(/只能作为/);
    expect(() => applyBranchInvestigation(withInventory, scope, { ...brief, topics: { arrival: "deleted_flag" } })).toThrow(/布尔变量/);
    expect(() => applyBranchInvestigation(withInventory, scope, { ...brief, actionSlots: { desktop: {
      move: brief.actionSlots.desktop.move, present: { dock: "below", row: 1, column: 5, columns: 4 },
    } } })).toThrow(/占用了同一个位置/);
    expect(() => applyBranchInvestigation(withInventory, scope, { ...brief, actionSlots: { desktop: {
      present: { dock: "above", row: 1, column: 10, columns: 4 },
    } } })).toThrow(/超出网格/);
    expect(() => applyBranchInvestigation(withInventory, scope, { ...brief, actionLooks: {
      evidence: { disabled: { background: "red" } },
    } })).toThrow(/状态颜色无效/);
    const investigation = loadProject(saveProject(applyBranchInvestigation(withInventory, scope, brief)));
    expect(readBranchInvestigation(investigation, scope)).toEqual(brief);
    const layers = defaultFieldLayers(brief);
    const target = layers.find(row=>row.target==="point:ledger")!;
    const custom = {...target,visibility:"unless" as const,when:{itemId:"record"},caption:"查看签字"};
    const fieldLayout = {mode:"scene" as const,layers:[custom,...layers.filter(row=>row!==target)]};
    const free = applyBranchInvestigation(withInventory,scope,{...brief,fieldLayout});
    expect(readBranchInvestigation(loadProject(saveProject(free)),scope)?.fieldLayout).toEqual(fieldLayout);
    expect(visibleFieldLayer(custom,"scene",true,()=>false)).toBe(true);
    expect(visibleFieldLayer(custom,"scene",true,()=>true)).toBe(false);
    expect(visibleFieldLayer(custom,"list",true,()=>false)).toBe(false);
    expect(fitFieldLayer({...custom,x:100,y:100,width:20,height:20})).toMatchObject({x:90,y:80});
    for (const invalid of [[...layers,target],layers.slice(1),layers.map(row=>row.target==="inspect"
      ? {...row,visibility:"list" as const} : row),layers.map(row=>row===target ? {...custom,when:{itemId:"gone"}} : row)]) {
      expect(()=>applyBranchInvestigation(withInventory,scope,{...brief,fieldLayout:{...fieldLayout,layers:invalid}})).toThrow(/自由布局/);
    }
    const withoutLedger = {...free,scripts:{...free.scripts,[sceneId]:{...free.scripts[sceneId]!,
      statements:[{...choice,options:choice.options.slice(1)}]}}};
    expect(readBranchInvestigation(withoutLedger,scope)?.fieldLayout?.layers.some(l=>l.target===custom.target)).toBe(false);
    const priority = applyBranchInvestigation(withInventory, scope, { ...brief, guideDock: "primary" });
    expect(readBranchInvestigation(loadProject(saveProject(priority)), scope)?.guideDock).toBe("primary");
    const removed = { ...investigation, variables: { ...investigation.variables, variables: [], preservedFields: {
      sharedInventory: { ...inventory, items: inventory.items.slice(1) },
    } } };
    expect(readBranchInvestigation(removed, scope)?.progress).toEqual({ ...progress, items: progress.items.slice(1) });
    expect(readBranchInvestigation(removed, scope)?.topics).toEqual({ arrival: "" });
    expect(readBranchInvestigation(removed, scope)?.points.ledger).toEqual(value.points.ledger);
    expect(readBranchInvestigation(removed, scope)?.guidance).toEqual({ ...guidance, steps: guidance.steps.slice(2) });
  });

  it("round trips two surfaces with independent device layouts and retains the native-only skin mode", () => {
    const desktop = defaultGameplayRegions("investigation", "desktop").slice().reverse();
    const mobile = defaultGameplayRegions("itemBook", "mobile");
    const gameplayLayouts = { investigation: { desktop }, itemBook: { mobile } };
    const project = createProjectTemplate("玩法布局", "88888888-7777-4000-8000-111111111111");
    const configured = applyWebPlayerAppearance(project, {
      ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), libraryOnly: "native", gameplayLayouts },
    });
    const skin = readWebPlayerAppearance(loadProject(saveProject(configured)))?.skin;
    expect(skin?.libraryOnly).toBe("native");
    expect(skin?.gameplayLayouts).toEqual(gameplayLayouts);
    expect(gameplayProfile(skin?.gameplayLayouts?.itemBook, "desktop")).toBeUndefined();
    expect(gameplayProfile(skin?.gameplayLayouts?.investigation, "mobile")).toEqual(
      desktop.map(region => ({ ...region, columns: 12 })),
    );
    expect(gameplayProfile(undefined, "mobile")).toBeUndefined();
  });

  it("rejects missing, duplicate and foreign regions, plus invalid spans and device names", () => {
    const itemBook = defaultGameplayRegions("itemBook", "desktop");
    const [first, ...rest] = itemBook;
    for (const desktop of [rest, [rest[0], ...rest], [{ ...first, id: "picture" }, ...rest], [{ ...first, columns: 13 }, ...rest]]) {
      expect(isWebGameplayLayouts({ itemBook: { desktop } })).toBe(false);
    }
    expect(isWebGameplayLayouts({ itemBook: { tablet: itemBook } })).toBe(false);
    expect(isWebGameplayLayouts({ itemBook: { desktop: itemBook } })).toBe(true);
    expect(isWebGameplayLayouts({ testimony: { statementLayout: "right" } })).toBe(true);
    expect(isWebGameplayLayouts({ testimony: { statementLayout: "dock" } })).toBe(true);
    expect(isWebGameplayLayouts({ testimony: { statementLayout: "unknown" } })).toBe(false);
    expect(isWebGameplayLayouts({ itemBook: { statementLayout: "right" } })).toBe(false);
  });

  it("round trips a separately placed button and inherits only unmodified appearance fields on mobile", () => {
    const pan = { id: gameplayButtonRegion("panRight"), columns: 4, align: "end" as const };
    const investigation = {
      desktop: [...defaultGameplayRegions("investigation", "desktop"), pan],
      buttonLooks: {
        desktop: { panRight: { label: "移向窗边", fill: "#b98e49", icon: "forward" as const } },
        mobile: { panRight: { label: "往右看", icon: "none" as const, radius: 0 } },
      },
    };
    const project = applyWebPlayerAppearance(createProjectTemplate("单独摆放", "88888888-7777-4000-8000-111111111111"),
      { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), gameplayLayouts: { investigation } } });
    const saved = readWebPlayerAppearance(loadProject(saveProject(project)))?.skin?.gameplayLayouts?.investigation;
    expect(gameplayProfile(saved, "mobile")?.at(-1)).toEqual({ ...pan, columns: 12 });
    expect(gameplayControlLook(saved, "mobile", "panRight")).toEqual({ label: "往右看", fill: "#b98e49", icon: "none", radius: 0 });
    expect(gameplayControlLook(saved, "desktop", "panRight")?.label).toBe("移向窗边");
    expect(isWebGameplayLayouts({ itemBook: investigation })).toBe(false);
    expect(isWebGameplayLayouts({ investigation: { buttonLooks: { desktop: { panRight: { fill: "url(example)" } } } } })).toBe(false);
  });

  it("keeps independent state images, explicit mobile removal, and references during skin transfer", () => {
    const investigation = { buttonLooks: {
      desktop: { panRight: { iconAssetId: "compass", textures: { normal: "brass", pressed: "pressed", hover: "shine" } } },
      mobile: { panRight: { iconAssetId: "", textures: { normal: "phone", hover: "" }, imageFit: "contain" as const } },
    } };
    const skin = { ...defaultWebPlayerSkin(), gameplayLayouts: { investigation } };
    expect(isWebGameplayLayouts(skin.gameplayLayouts)).toBe(true);
    expect(gameplayControlLook(investigation, "mobile", "panRight")).toEqual({
      iconAssetId: "", textures: { normal: "phone", pressed: "pressed", hover: "" }, imageFit: "contain",
    });
    expect(webPlayerSkinImageReferences(skin)).toEqual(expect.arrayContaining(["compass", "brass", "pressed", "shine", "phone"]));
    const mapped = remapWebPlayerSkinReferences(skin, id => id === "pressed" ? "" : "import_" + id);
    expect(gameplayControlLook(mapped.gameplayLayouts?.investigation, "mobile", "panRight")?.textures)
      .toEqual({ normal: "import_phone", pressed: "", hover: "" });
    expect(webPlayerSkinImageReferences(mapped)).not.toContain("pressed");
    expect(isWebGameplayLayouts({ investigation: { buttonLooks: { desktop: { panRight: { textures: { focus: "brass" } } } } } }))
      .toBe(false);
    const project = createProjectTemplate("按钮贴图", "88888888-7777-4000-8000-111111111111");
    expect(() => applyWebPlayerAppearance(project, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin })).toThrow(/缺失/u);
  });

  it("supports inspection button looks and assets without adding buttons to the book canvas", () => {
    const itemBook = { buttonLooks: {
      desktop: {
        inspectRecord: { label: "盖章入档", textures: { pressed: "brass_press" } },
        inspectRecorded: { label: "已入档", textures: { disabled: "ledger_closed" } },
      },
      mobile: { inspectRecord: { label: "入档" } },
    } };
    const skin = { ...defaultWebPlayerSkin(), gameplayLayouts: { itemBook } };
    expect(isWebGameplayLayouts(skin.gameplayLayouts)).toBe(true);
    expect(webPlayerSkinImageReferences(skin)).toEqual(expect.arrayContaining(["brass_press", "ledger_closed"]));
    const mapped = remapWebPlayerSkinReferences(skin, id => "import_" + id).gameplayLayouts?.itemBook;
    expect(gameplayControlLook(mapped, "mobile", "inspectRecord"))
      .toEqual({ label: "入档", textures: { pressed: "import_brass_press" } });
    expect(gameplayControlLook(mapped, "mobile", "inspectRecorded")?.textures).toEqual({ disabled: "import_ledger_closed" });
    const misplaced = { id: gameplayButtonRegion("inspectRecord"), align: "fill", columns: 12 };
    expect(isWebGameplayLayouts({ itemBook: { ...itemBook, desktop: [...defaultGameplayRegions("itemBook", "desktop"), misplaced] } }))
      .toBe(false);
  });

  it("validates click and successful-record motion separately and allows mobile to opt out", () => {
    const click = defaultWebLayoutMotionCue("click", "press");
    const success = defaultWebLayoutMotionCue("entrance", "pop");
    const itemBook = { buttonLooks: {
      desktop: { inspectNext: { feedbackMotion: click }, inspectRecorded: { feedbackMotion: success } },
      mobile: { inspectNext: { feedbackMotion: false as const } },
    } };
    expect(isWebGameplayLayouts({ itemBook })).toBe(true);
    expect(gameplayControlLook(itemBook, "desktop", "inspectNext")?.feedbackMotion).toEqual(click);
    expect(gameplayControlLook(itemBook, "mobile", "inspectNext")?.feedbackMotion).toBe(false);
    expect(gameplayControlLook(itemBook, "mobile", "inspectRecorded")?.feedbackMotion).toEqual(success);
    expect(isWebGameplayLayouts({ itemBook: { buttonLooks: { desktop: { inspectRecorded: { feedbackMotion: click } } } } })).toBe(false);
    expect(isWebGameplayLayouts({ itemBook: { buttonLooks: { desktop: { inspectOpen: { feedbackMotion: success } } } } })).toBe(false);
  });

  it("round trips separate tile profiles and orders the currently visible items", () => {
    const itemTiles = {
      desktop: { ...defaultItemTileProfile("desktop"), order: ["missing", "record", "key"], entries: { record: { columns: 2, selectedEdge: "#ecc87a" } } },
      mobile: { ...defaultItemTileProfile("mobile"), order: ["key"], content: "name" as const },
    };
    const project = createProjectTemplate("道具格", "88888888-7777-4000-8000-111111111111");
    const configured = applyWebPlayerAppearance(project, {
      ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), gameplayLayouts: { itemBook: { itemTiles } } },
    });
    expect(readWebPlayerAppearance(loadProject(saveProject(configured)))?.skin?.gameplayLayouts?.itemBook?.itemTiles).toEqual(itemTiles);
    const visible = [{ id: "new_item" }, { id: "key" }, { id: "record" }];
    expect(orderedItemTiles(visible, itemTiles.desktop).map(item => item.id)).toEqual(["record", "key", "new_item"]);
    expect(orderedItemTiles(visible, itemTiles.mobile).map(item => item.id)).toEqual(["key", "new_item", "record"]);
    expect(isWebGameplayLayouts({ investigation: { itemTiles } })).toBe(false);
    expect(isWebGameplayLayouts({ itemBook: { itemTiles: { desktop: { ...itemTiles.desktop, order: ["key", "key"] } } } })).toBe(false);
  });

  it("persists free placement and accepts only non-overlapping, in-bounds rectangles", () => {
    const record = { x: 8, y: 12, width: 40, height: 30 };
    const key = { x: 58, y: 54, width: 30, height: 28 };
    const board = { enabled: true, height: 320, positions: { key, record } };
    const desktop = { ...defaultItemTileProfile("desktop"), board };
    const project = createProjectTemplate("自由摆放", "88888888-7777-4000-8000-111111111111");
    const configured = applyWebPlayerAppearance(project, {
      ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), gameplayLayouts: { itemBook: { itemTiles: { desktop } } } },
    });
    expect(readWebPlayerAppearance(loadProject(saveProject(configured)))?.skin?.gameplayLayouts?.itemBook?.itemTiles?.desktop?.board).toEqual(board);
    expect(canPlaceItemTile(board.positions, "record", { ...record, x: 63 })).toBe(false);
    expect(canPlaceItemTile(board.positions, "third", { x: 38, y: 12, width: 38, height: 30 })).toBe(false);
    expect(canPlaceItemTile(board.positions, "third", { x: 48, y: 12, width: 38, height: 30 })).toBe(true);
    const visible = [{ id: "unplaced" }, { id: "key" }];
    expect(partitionItemTileBoard(visible, board)).toEqual({
      placed: [{ item: visible[1], position: key }], automatic: [visible[0]],
    });
  });

  it("round trips investigation canvases, including a detached button and a paused phone canvas", () => {
    const desktop = defaultInvestigationWindow("desktop");
    const mobile = { ...defaultInvestigationWindow("mobile"), enabled: false };
    const detached = gameplayButtonRegion("panLeft");
    const positions = { ...desktop.positions, [detached]: { x: 72, y: 3, width: 24, height: 10 } };
    const windows = { desktop: { ...desktop, positions }, mobile };
    const project = createProjectTemplate("调查自由布局", "88888888-7777-4000-8000-111111111111");
    const configured = applyWebPlayerAppearance(project, {
      ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), gameplayLayouts: { investigation: { windows } } },
    });
    const saved = readWebPlayerAppearance(loadProject(saveProject(configured)))?.skin?.gameplayLayouts?.investigation;
    expect(saved?.windows).toEqual(windows);
    expect(gameplayWindowRegions("investigation", saved, "desktop")?.map(region => region.id)).toContain(detached);
    expect(gameplayWindowRegions("investigation", saved, "mobile")).toBeUndefined();
    expect(isWebGameplayLayouts({ investigation: { windows: { mobile: defaultInvestigationWindow("mobile") } } })).toBe(true);
    expect(isWebGameplayLayouts({ itemBook: { windows } })).toBe(false);
    const validPicture = desktop.positions.picture!;
    for (const picture of [{ ...validPicture, x: 25 }, { ...validPicture, y: 60 }, { ...validPicture, width: 15 }]) {
      expect(isWebGameplayLayouts({ investigation: { windows: { desktop: { ...desktop, positions: { ...positions, picture } } } } })).toBe(false);
    }
  });

  it("persists separate browsing and submitting canvases with same-device inheritance and an explicit grid override", () => {
    const desktop = defaultItemBookWindow("desktop", false);
    const mobile = defaultItemBookWindow("mobile", false);
    const submission = defaultItemBookWindow("desktop", true);
    const action = gameplayButtonRegion("confirmKeep");
    const submissionWithButton = { ...submission, positions: {
      ...submission.positions, [action]: { x: 73, y: 84, width: 24, height: 12 },
    } };
    const disabled = { ...defaultItemBookWindow("mobile", true), enabled: false };
    const itemBook = { windows: { desktop, mobile }, submissionWindows: { desktop: submissionWithButton, mobile: disabled } };
    const project = applyWebPlayerAppearance(createProjectTemplate("道具册窗口", "88888888-7777-4000-8000-111111111111"),
      { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), gameplayLayouts: { itemBook } } });
    const saved = readWebPlayerAppearance(loadProject(saveProject(project)))?.skin?.gameplayLayouts?.itemBook;
    expect(saved).toEqual(itemBook);
    expect(gameplayWindowLayout(saved, "desktop")).toEqual(desktop);
    expect(gameplayWindowLayout(saved, "desktop", true)).toEqual(submissionWithButton);
    expect(gameplayWindowLayout({ windows: { mobile } }, "mobile", true)).toEqual(mobile);
    expect(gameplayWindowLayout({ windows: { desktop } }, "mobile", true)).toBeUndefined();
    expect(gameplayWindowRegions("itemBook", saved, "mobile", true)).toBeUndefined();
    expect(gameplayWindowRegions("itemBook", saved, "desktop", true)?.map(region => region.id)).toContain(action);
    expect(gameplayWindowRegions("itemBook", saved, "desktop")?.map(region => region.id)).not.toContain(action);
    expect(isWebGameplayLayouts({ investigation: { submissionWindows: { desktop: defaultInvestigationWindow("desktop") } } })).toBe(false);
  });

  it("round trips testimony control placements and keyboard overrides, and rejects effective shortcut conflicts", () => {
    const testimony = {
      windows: { desktop: defaultTestimonyWindow("desktop"), mobile: defaultTestimonyWindow("mobile") },
      shortcuts: { testimonyNext: "d", testimonyPresent: "r", testimonyList: "" } as const,
    };
    const project = applyWebPlayerAppearance(createProjectTemplate("盘问舞台", "88888888-7777-4000-8000-111111111111"),
      { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), gameplayLayouts: { testimony } } });
    const stored = readWebPlayerAppearance(loadProject(saveProject(project)))?.skin?.gameplayLayouts?.testimony;
    expect(stored).toEqual(testimony);
    expect(testimonyShortcuts(stored)).toEqual({
      testimonyPrevious: "ArrowLeft", testimonyNext: "d", testimonyPress: "q", testimonyPresent: "r", testimonyList: "", testimonyReview: "",
    });
    expect(gameplayWindowRegions("testimony", stored, "desktop")?.map(region => region.id)).toContain(gameplayButtonRegion("testimonyPresent"));
    expect(gameplayWindowRegions("testimony", stored, "mobile")?.map(region => region.id)).not.toContain(gameplayButtonRegion("testimonyPresent"));
    expect(isWebGameplayLayouts({ testimony: { shortcuts: { testimonyPresent: "q" } } })).toBe(false);
    expect(isWebGameplayLayouts({ investigation: { shortcuts: testimony.shortcuts } })).toBe(false);
    expect(testimonyOptionAction("scene_play_case1_line_alpha", "option_case1_line_alpha_menu_dossier")).toBe("testimonyPresent");
    expect(testimonyOptionAction("scene_play_case1_revised_alpha", "option_case1_revised_alpha_menu_nav_next_beta")).toBe("testimonyNext");
    expect(testimonyOptionAction("scene_play_case1_line_alpha", "option_case1_line_beta_menu_press")).toBeUndefined();
    expect(testimonyOptionAction("scene_play_case1_round_alpha", "option_case1_round_alpha_menu_press")).toBeUndefined();
  });

  it("keeps hand-authored bindings with their own story branch across reorder, archive reload and option removal", () => {
    const base = createProjectTemplate("封签复核", "88888888-7777-4000-8000-111111111111");
    const sceneId = base.manifest.entrySceneId;
    const scope = { sceneId, choiceId: "first_question" };
    const options = [
      { id: "ask", label: "问一问", targetSceneId: sceneId },
      { id: "show", label: "拿出资料", targetSceneId: sceneId },
      { id: "review", label: "查看证物", targetSceneId: sceneId },
    ];
    const script = { ...base.scripts[sceneId]!, preservedFields: { unrelated: "保留" }, statements: [
      { kind: "choice", id: scope.choiceId, prompt: "封签完整。", options },
      { kind: "choice", id: "another", prompt: "请核对登记。", options: options.map(option => ({ ...option, id: option.id + "_two" })) },
    ] };
    const project = { ...base, scripts: { ...base.scripts, [sceneId]: script } };
    const binding = { testimonyPress: "ask", testimonyPresent: "show", testimonyReview: "review" };
    expect(() => applyTestimonyChoiceBindings(project, scope, { testimonyPress: "ask", testimonyPresent: "ask" })).toThrow(/只能绑定一项/);
    expect(() => applyTestimonyChoiceBindings(project, scope, { testimonyPress: "ask_two" })).toThrow(/当前分支/);
    const saved = loadProject(saveProject(applyTestimonyChoiceBindings(project, scope, binding)));
    expect(readTestimonyChoiceBindings(saved, scope)).toEqual(binding);
    expect(readTestimonyChoiceBindings(saved, { ...scope, choiceId: "another" })).toEqual({});
    const replaceOptions = (next: typeof options) => ({ ...saved, scripts: { ...saved.scripts, [sceneId]: {
      ...saved.scripts[sceneId]!, statements: [{ ...script.statements[0]!, options: next }, script.statements[1]!],
    } } });
    expect(readTestimonyChoiceBindings(replaceOptions([...options].reverse()), scope)).toEqual(binding);
    expect(readTestimonyChoiceBindings(replaceOptions(options.slice(1)), scope)).toEqual({ testimonyPresent: "show", testimonyReview: "review" });
    expect(applyTestimonyChoiceBindings(saved, scope, {}).scripts[sceneId]?.preservedFields).toEqual({ unrelated: "保留" });
    const withMeter = { ...saved, variables: { ...saved.variables, variables: [
      { id: "chances", name: "核对机会", type: "number", defaultValue: 3, scope: "story" },
    ] } };
    const display = { speaker: "沈岚", line: 2, total: 2, revised: true as const, instruction: "先追问交接的具体时间。", meter: {
      variableId: "chances", maximum: 3, label: "核对机会",
    } };
    expect(() => applyTestimonyChoiceDisplay(withMeter, scope, { ...display, line: 3 })).toThrow(/有效的句序/);
    expect(() => applyTestimonyChoiceDisplay(saved, scope, display)).toThrow(/数值变量/);
    expect(() => applyTestimonyChoiceDisplay(withMeter, scope, { ...display, instruction: "换\n行" })).toThrow(/单行文字/);
    const note = { label:"对照原话", original:"我没看清。", text:"她改口说看见了。", unlock:"asked" };
    const unlocked = { ...withMeter, variables: { ...withMeter.variables, variables: [
      ...withMeter.variables.variables,{id:"asked",name:"追问结束",type:"boolean",defaultValue:false,scope:"story"},
    ] } };
    const guided = loadProject(saveProject(applyTestimonyChoiceDisplay(unlocked,scope,{
      ...display,commandBar:true,suggestedAction:"testimonyPress"
    })));
    expect(readTestimonyChoiceDisplay(guided,scope)?.suggestedAction).toBe("testimonyPress");
    expect(()=>applyTestimonyChoiceDisplay(unlocked,scope,{...display,suggestedAction:"testimonyPress"})).toThrow(/重点操作/);
    const recorded = loadProject(saveProject(applyTestimonyChoiceDisplay(unlocked, scope, { ...display, note })));
    const savedNote = readTestimonyChoiceDisplay(recorded, scope)?.note;
    expect(visibleTestimonyNote(savedNote,{asked:true})).toEqual(note);
    expect(visibleTestimonyNote(savedNote,{asked:false})).toBeUndefined();
    expect(visibleTestimonyNote(savedNote,{asked:1})).toBeUndefined();
    expect(readTestimonyChoiceDisplay({...recorded,variables:withMeter.variables},scope)?.note).toBeUndefined();
    expect(()=>applyTestimonyChoiceDisplay(withMeter,scope,{...display,note})).toThrow(/笔记/);
    const reading = { speed: 18, pause: 250, instantReread: true, advanceOnText: true, directTurn: true } as const;
    expect(readTestimonyChoiceDisplay(loadProject(saveProject(applyTestimonyChoiceDisplay(withMeter, scope, { ...display, reading }))), scope)?.reading).toEqual(reading);
    expect(() => applyTestimonyChoiceDisplay(withMeter, scope, { ...display, reading: { speed: 0 } })).toThrow(/证词速度/);
    expect(() => applyTestimonyChoiceDisplay(withMeter, scope, { ...display, reading: { speed: "project", pause: -1 } })).toThrow(/标点停顿/);
    const review={...display,commandBar:true,showNavigation:true,reviewGroup:"顺序",reviewAtEnd:true,reviewByLine:true} as const;
    const reviewed=loadProject(saveProject(applyTestimonyChoiceDisplay(withMeter,scope,review)));
    expect(readTestimonyChoiceDisplay(reviewed,scope)).toEqual(review);
    expect(()=>applyTestimonyChoiceDisplay(withMeter,scope,{...display,reviewByLine:true})).toThrow(/末句回顾/);
    const configured = loadProject(saveProject(applyTestimonyChoiceDisplay(withMeter, scope, display)));
    expect(readTestimonyChoiceDisplay(configured, scope)).toEqual(display);
    expect(readTestimonyChoiceBindings(configured, scope)).toEqual(binding);
    const { meter: _meter, ...withoutMeter } = display;
    expect(readTestimonyChoiceDisplay({ ...configured, variables: saved.variables }, scope)).toEqual(withoutMeter);
    expect(readTestimonyChoiceDisplay(applyTestimonyChoiceDisplay(configured, scope, undefined), scope)).toBeUndefined();
  });
});

it("reviews just the chosen action and only currently visible goals before committing", () => {
  const review = {optionId:"sleep", title:"结束今天", accept:"休息", cancel:"取消", includeBack:true} as const;
  const summary: ActivitySummary = {title:"准备", review:{...review, onlyMissing:true}, rows:[
    {label:"车票", variable:"ticket", target:"due"},
    {label:"热茶", variable:"tea", target:1, when:{match:"all", rules:[{variableId:"tea_order", operator:"eq", value:1}]}},
  ]};
  const values = Object.freeze({ticket:1, due:3, tea:0, tea_order:0});
  expect(activityReviewRows(summary, values, "shop")).toEqual([]);
  expect(activityReviewRows(summary, values, "sleep")).toMatchObject([{label:"车票", missing:2}]);
  expect(activityReviewRows(summary, {...values, due:0}, "sleep")).toEqual([]);
  expect(activityReviewRows(summary, {...values, ticket:3}, "sleep")).toEqual([]);
  expect(activityReviewRows(summary, {...values, ticket:3, tea_order:1}, "sleep")).toMatchObject([
    {label:"车票", met:true}, {label:"热茶", missing:1},
  ]);
  expect(activityReviewRows({...summary, review}, {...values, ticket:3}, "sleep")).toMatchObject([{met:true}]);
  const project = createProjectTemplate("打工", "88888888-7777-4000-8000-111111111111");
  expect(activitySummaryProblem(project, summary, ["shop"])).toMatch(/核对的行动/);
});
