export const pictures=[
 new URL('../process/media/source-0.webp',import.meta.url).href,
 new URL('../process/media/source-1.webp',import.meta.url).href,
 new URL('../process/media/source-2.webp',import.meta.url).href,
 new URL('../process/media/source-3.webp',import.meta.url).href,
 new URL('../process/media/source-4.webp',import.meta.url).href,
 null,
 new URL('../process/media/source-6.webp',import.meta.url).href,
 new URL('../process/media/source-7.webp',import.meta.url).href,
 null,
 new URL('../process/media/source-9.webp',import.meta.url).href,
 null,
 null,
 null,
]
export async function getImage(index){
 const img=new Image()
 img.src=pictures[index]
 await img.decode()
 const c=document.createElement('canvas')
 c.width=img.naturalWidth;c.height=img.naturalHeight
 c.getContext('2d').drawImage(img,0,0)
 const blob=await new Promise(resolve=>c.toBlob(resolve))
 return new Uint8Array(await blob.arrayBuffer())
}
