import { useEffect, useRef, useState } from "react";
import { AmbientLight, Box3, DirectionalLight, Group, LoadingManager, Mesh, PerspectiveCamera,
  Raycaster, Scene, Texture, Vector2, Vector3, WebGLRenderer, type Object3D, type Material } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { ITEM_INSPECTION_MODEL_MIME, type ItemInspectionSurfacePoint, type SharedItemInspectionPoint } from "@world-studio/project-domain";
import { inspectUntrustedMedia } from "@world-studio/project-persistence";
import "./item-inspection-object.css";

type SurfacePoint = SharedItemInspectionPoint & { readonly surface: ItemInspectionSurfacePoint };
type Pin = { readonly id: string; readonly x: number; readonly y: number };
type ModelStatus = "loading" | "ready" | "failed";
type ModelProps = {
  readonly source: string;
  readonly zoom?: number;
  readonly points: readonly SharedItemInspectionPoint[];
  readonly selected: string;
  readonly onSelect: (id: string) => void;
  readonly onPick?: ((position: ItemInspectionSurfacePoint) => void) | undefined;
  readonly onView?: ((status: ModelStatus, visible: readonly string[]) => void) | undefined;
};

function releaseModel(root: Object3D) {
  const geometries = new Set<Mesh["geometry"]>(), materials = new Set<Material>(), textures = new Set<Texture>();
  root.traverse(node => {
    if (!(node instanceof Mesh)) return;
    geometries.add(node.geometry);
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) materials.add(material);
  });
  for (const material of materials) {
    for (const value of Object.values(material)) if (value instanceof Texture) textures.add(value);
    material.dispose();
  }
  for (const texture of textures) texture.dispose();
  for (const geometry of geometries) geometry.dispose();
}

export function ItemInspectionModelView(props: ModelProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const live = useRef(props);
  live.current = props;
  const actions = useRef<{ draw: () => void; rotate: (yaw: number, pitch: number) => void; pick: (x: number, y: number) => void }>(undefined);
  const pose = useRef({ yaw: 0, pitch: 0 });
  const drag = useRef<{ pointer: number; x: number; y: number; yaw: number; pitch: number; moved: boolean }>(undefined);
  const tap = useRef<{ pointer: number; x: number; y: number }>(undefined);
  const [status, setStatus] = useState<ModelStatus>("loading");
  const [pins, setPins] = useState<readonly Pin[]>([]);
  useEffect(() => {
    const surface = stage.current, target = canvas.current;
    if (!surface || !target) return;
    const cancel = new AbortController();
    let renderer: WebGLRenderer | undefined, content: Object3D | undefined, frame = 0, visibleKey = "";
    let renderedWidth = 0, renderedHeight = 0, failed = false;
    const camera = new PerspectiveCamera(38, 1, .1, 30);
    const scene = new Scene(), model = new Group(), ray = new Raycaster();
    const light = new DirectionalLight(0xffffff, 2.6);
    light.position.set(3, 5, 6);
    scene.add(model, light, new AmbientLight(0xffffff, 2.0));
    pose.current = { yaw: 0, pitch: 0 };
    setStatus("loading"); setPins([]); live.current.onView?.("loading", []);

    const draw = () => {
      if (frame || failed || !content || !renderer) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const { clientWidth: width, clientHeight: height } = surface;
        if (!width || !height || !content || !renderer) return;
        const { zoom = 1, points, onView } = live.current;
        camera.aspect = width / height;
        camera.position.z = 4.9 / Math.min(1, camera.aspect);
        camera.zoom = zoom;
        camera.updateProjectionMatrix(); camera.updateMatrixWorld();
        model.rotation.set(pose.current.pitch, pose.current.yaw, 0);
        model.updateMatrixWorld(true);
        if (renderedWidth !== width || renderedHeight !== height) {
          renderedWidth = width; renderedHeight = height;
          renderer.setSize(width, height, false);
        }
        renderer.render(scene, camera);
        const next: Pin[] = [];
        for (const point of points) {
          if (!point.surface) continue;
          const world = model.localToWorld(new Vector3(point.surface.x, point.surface.y, point.surface.z));
          const screen = world.clone().project(camera);
          if (Math.max(Math.abs(screen.x), Math.abs(screen.y), Math.abs(screen.z)) > 1) continue;
          const direction = world.clone().sub(camera.position), distance = direction.length();
          ray.set(camera.position, direction.normalize());
          const hit = ray.intersectObject(content, true)[0];
          if (!hit || Math.abs(hit.distance - distance) > .035) continue;
          next.push({ id: point.id, x: (screen.x + 1) * 50, y: (1 - screen.y) * 50 });
        }
        setPins(next);
        const ids = next.map(point => point.id), key = JSON.stringify(ids);
        if (key !== visibleKey) { visibleKey = key; onView?.("ready", ids); }
      });
    };
    const fail = () => {
      failed = true;
      cancelAnimationFrame(frame); frame = 0;
      if (!cancel.signal.aborted) { setStatus("failed"); setPins([]); live.current.onView?.("failed", []); }
    };
    const resize = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(draw);
    resize?.observe(surface);
    target.addEventListener("webglcontextlost", fail);
    void (async () => {
      try {
        renderer = new WebGLRenderer({ canvas: target, alpha: true, antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        const response = await fetch(props.source, { signal: cancel.signal });
        if (!response.ok) throw Error("GLB unavailable");
        const bytes = await response.arrayBuffer();
        inspectUntrustedMedia(new Uint8Array(bytes), ITEM_INSPECTION_MODEL_MIME, "other");
        const manager = new LoadingManager().setURLModifier(url => {
          if (!url.startsWith("blob:") && !url.startsWith("data:")) throw Error("GLB requires an external resource");
          return url;
        });
        const loaded = (await new GLTFLoader(manager).parseAsync(bytes, "")).scene;
        if (cancel.signal.aborted || failed) { releaseModel(loaded); return; }
        content = loaded;
        const bounds = new Box3().setFromObject(content), size = bounds.getSize(new Vector3());
        const span = Math.max(size.x, size.y, size.z);
        if (!Number.isFinite(span) || span <= 0) throw Error("GLB has no visible geometry");
        const normal = new Group();
        normal.scale.setScalar(2 / span);
        normal.position.copy(bounds.getCenter(new Vector3()).multiplyScalar(-2 / span));
        normal.add(content); model.add(normal);
        actions.current = {
          draw,
          rotate: (yaw, pitch) => {
            pose.current = { yaw: yaw % (2 * Math.PI), pitch: Math.max(-Math.PI / 2, Math.min(Math.PI / 2, pitch)) };
            draw();
          },
          pick: (x, y) => {
            const bounds = surface.getBoundingClientRect();
            ray.setFromCamera(new Vector2((x - bounds.left) * 2 / bounds.width - 1, 1 - (y - bounds.top) * 2 / bounds.height), camera);
            const hit = content && ray.intersectObject(content, true)[0];
            if (!hit) return;
            const point = model.worldToLocal(hit.point);
            live.current.onPick?.({ x: point.x, y: point.y, z: point.z });
          },
        };
        setStatus("ready"); live.current.onView?.("ready", []); draw();
      } catch { fail(); }
    })();
    return () => {
      cancel.abort(); cancelAnimationFrame(frame); resize?.disconnect(); actions.current = undefined;
      target.removeEventListener("webglcontextlost", fail);
      if (content) releaseModel(content);
      renderer?.dispose();
    };
  }, [props.source]);
  useEffect(() => { actions.current?.draw(); }, [props.zoom, props.points]);

  return <div className="player-item-inspection__object item-inspection-model" ref={stage}
    role="group" aria-label="旋转 GLB 模型" tabIndex={0} data-model-status={status}
    onKeyDown={event => {
      if (event.target !== event.currentTarget) return;
      const { yaw, pitch } = pose.current, step = Math.PI / 12;
      switch (event.key) {
        case "ArrowLeft": actions.current?.rotate(yaw - step, pitch); break;
        case "ArrowRight": actions.current?.rotate(yaw + step, pitch); break;
        case "ArrowUp": actions.current?.rotate(yaw, pitch + step); break;
        case "ArrowDown": actions.current?.rotate(yaw, pitch - step); break;
        case "Home": actions.current?.rotate(0, 0); break;
        default: return;
      }
      event.preventDefault();
    }} onPointerDown={event => {
      if (status !== "ready" || event.button !== 0 || !event.isPrimary || (event.target instanceof Element && event.target.closest("button"))) return;
      drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, ...pose.current, moved: false };
      event.currentTarget.setPointerCapture(event.pointerId);
    }} onPointerMove={event => {
      const start = drag.current;
      if (!start || start.pointer !== event.pointerId) return;
      const dx = event.clientX - start.x, dy = event.clientY - start.y;
      start.moved ||= Math.hypot(dx, dy) >= 5;
      if (start.moved) actions.current?.rotate(start.yaw + dx * 2 * Math.PI / event.currentTarget.clientWidth,
        start.pitch + dy * Math.PI / event.currentTarget.clientHeight);
    }} onPointerUp={event => {
      const start = drag.current;
      if (start?.pointer !== event.pointerId) return;
      drag.current = undefined;
      if (!start.moved) actions.current?.pick(event.clientX, event.clientY);
    }} onLostPointerCapture={() => { drag.current = undefined; }}>
    <canvas ref={canvas} aria-hidden="true"/>
    {props.onPick && status === "ready" && <button type="button" className="model-reset" onClick={() => actions.current?.rotate(0, 0)}>回到初始角度</button>}
    {status !== "ready" && <p role="status">{status === "loading" ? "正在载入模型…" : "此设备暂时无法显示模型。"}</p>}
    {status === "ready" && <div className="player-item-inspection__object-hotspots">
      {pins.map(pin => {
        const index = props.points.findIndex(point => point.id === pin.id), point = props.points[index] as SurfacePoint | undefined;
        if (!point) return null;
        return <button type="button" key={pin.id} aria-label={`模型检查点 ${index + 1}：${point.label || "未命名"}`}
          aria-pressed={props.selected === pin.id}
          style={{ left: `clamp(22px, ${pin.x}%, calc(100% - 22px))`, top: `clamp(22px, ${pin.y}%, calc(100% - 22px))` }}
          onClick={() => props.onSelect(pin.id)} onPointerDown={event => {
            if (event.isPrimary && event.pointerType === "touch") tap.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY };
          }} onPointerUp={event => {
            const start = tap.current;
            if (start?.pointer !== event.pointerId) return;
            tap.current = undefined;
            if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < 10 &&
              event.currentTarget.contains(event.currentTarget.ownerDocument.elementFromPoint(event.clientX, event.clientY))) props.onSelect(pin.id);
          }} onPointerCancel={() => { tap.current = undefined; }}>{index + 1}</button>;
      })}
    </div>}
  </div>;
}
