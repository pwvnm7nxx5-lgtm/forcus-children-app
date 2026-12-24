/* The group scripts contain the exact same generated illustration data as
   the portable catalog-data.json used by 学びのにわ. All assets are local. */
(function(root){
'use strict';
const items=root.__SentencePictureData||[];
if(new Set(items.map(x=>x.id)).size!==items.length)throw new Error('duplicate illustration id');
root.SentencePictureCatalog=Object.freeze(items.map(item=>Object.freeze({...item,art:'<img src="'+item.image+'" alt="" width="'+item.width+'" height="'+item.height+'" />'})));
})(typeof window==='undefined'?globalThis:window);
