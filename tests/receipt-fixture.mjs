// Offline synthetic receipts only; never imported by the site or deployed backend.
import {hmac} from '../backend/worker.mjs';
import {saveDigestFields} from '../assets/attribution.js';
export async function signedReceipt(key,lead,requestId,now=Math.floor(Date.now()/1000)) {
 const digest=await hmac(key,JSON.stringify(saveDigestFields(lead)));
 const payload=JSON.stringify({protocol:lead.attribution?'mypage-save-attribution-v1':'mypage-save-v1',saved:true,requestId,digest,verifiedAt:now,...(lead.attribution?{attributionSaved:true}:{})});
 return {saved:true,protocol:'mypage-v2',requestId,confirmation:{payload,signature:await hmac(key,'save.'+payload)}};
}
