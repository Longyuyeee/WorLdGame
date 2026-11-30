import {readFileSync} from 'node:fs';
import {createBlobDigest,inspectUntrustedMedia,type BlobDigest} from '@world-studio/project-persistence';
import {jointPageTransferFixture} from './joint-page-transfer.fixture';
import {mediaInspectionToJson} from './media-inspection-client';
export function jointBundleFixture(){
 const f=jointPageTransferFixture(),png=new Uint8Array(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64')),font=new Uint8Array(readFileSync('assets/skin-demo/letter-demo.woff2')),blobs=new Map<BlobDigest,Uint8Array>();
 const assets=f.project.assets.assets.map(asset=>{if(!f.file.resources.some(r=>r.id===(asset.assetId??('id' in asset?asset.id:''))))return asset;const kind=asset.kind==='font'?'font':asset.kind==='character'?'character':'ui',bytes=kind==='font'?font:png,mimeType=kind==='font'?'font/woff2':'image/png',digest=createBlobDigest(bytes);blobs.set(digest,bytes);return {...asset,source:{digest,mimeType,byteLength:bytes.byteLength},assetIndexMetadata:{inspection:mediaInspectionToJson(inspectUntrustedMedia(bytes,mimeType,kind))}};});
 return {...f,project:{...f.project,assets:{...f.project.assets,assets}},reader:{read:async(id:BlobDigest)=>blobs.get(id)??null},blobs};
}
