// 暫時：試跑 5 張 OpenAI 去背修圖，只有持有一次性代碼的人能呼叫，跑完就刪掉
const crypto=require('crypto');
const IDS=['bc6383facdd3','0b5c08823274','e81f414868b9','23da0a51aca6','f30b40656e92'];
const PROMPT=`Cut out the main person from this photo on a fully transparent background, as a clean sports-league player portrait.
Keep it a photograph of the same real person. Do not change their identity, face shape, facial features, age, expression, hairstyle, body shape, skin tone, pose, hands, clothing, logos or lettering on clothes, or anything they are holding.
Only do light retouching: even, natural studio-like lighting, neutral white balance (remove colored light casts), a little noise and blur cleanup, slightly smoother skin while keeping real texture.
Remove everything else: other people, furniture, walls, floor, black bars and graphics that are not part of the person. Clean edges around hair, fingers and the dart. Do not invent body parts that are outside the original photo. No text, no shadow, no border.`;
module.exports=async(req,res)=>{
 const h=crypto.createHash('sha256').update(String(req.headers['x-test']||'')).digest('hex');
 if(req.method!=='POST'||h!=='a83ee01620c7f69dbb8cf802c89adf99f19e674c1bdcf0cd57734397fd83eda3')return res.status(404).end();
 const {id,quality}=req.body||{};
 if(!IDS.includes(id)||!['low','medium','high'].includes(quality))return res.status(400).json({error:'bad'});
 if(!process.env.OPENAI_API_KEY)return res.status(500).json({error:'no key in this environment'});
 const f=new FormData();f.append('model','gpt-image-2.6-sunburst');f.append('prompt',PROMPT);f.append('size','1024x1536');f.append('quality',quality);f.append('background','transparent');f.append('output_format','webp');f.append('output_compression','90');
 f.append('image[]',new Blob([await (await fetch('https://ttdarts.com/images/players/'+id+'.webp')).arrayBuffer()],{type:'image/webp'}),id+'.webp');
 const t=Date.now();const r=await fetch('https://api.openai.com/v1/images/edits',{method:'POST',headers:{Authorization:'Bearer '+process.env.OPENAI_API_KEY},body:f});
 const j=await r.json();if(!r.ok)return res.status(502).json({error:j.error&&j.error.message,code:j.error&&j.error.code});
 res.status(200).json({usage:j.usage,ms:Date.now()-t,b64:j.data[0].b64_json});
};
