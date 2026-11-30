import type {CSSProperties} from 'react';
import {contactAvatarClip,contactAvatarRadius,type ContactAvatarFrame} from '@world-studio/project-domain';
import './contact-avatar.css';

export function ContactAvatarImage({src,alt='',frame}:{src:string;alt?:string;frame:ContactAvatarFrame}) {
 return <span className='contact-avatar-frame' data-avatar-frame={`${frame.x},${frame.y},${frame.zoom}`} style={{borderRadius:contactAvatarRadius(frame),clipPath:contactAvatarClip(frame)} as CSSProperties}><img src={src} alt={alt} draggable={false} style={{position:'absolute',maxWidth:'none',maxHeight:'none',width:`${frame.zoom}%`,height:`${frame.zoom}%`,left:`${(100-frame.zoom)*frame.x/100}%`,top:`${(100-frame.zoom)*frame.y/100}%`,objectFit:frame.fit,objectPosition:`${frame.x}% ${frame.y}%`,borderRadius:0,padding:0,border:0}}/></span>;
}
