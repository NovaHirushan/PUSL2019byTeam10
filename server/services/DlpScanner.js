const DlpRules=Object.freeze([
{Category:"off_platform_payment",Score:95,Pattern:/\b(paypal|venmo|zelle|cash\s?app|payoneer|wise\.com|usdt|bitcoin|btc|eth|crypto|wire\s+directly|pay\s+outside|direct\s+(?:transfer|wire))\b/gi},
{Category:"social_handle",Score:90,Pattern:/\b(whats\s?app|telegram|t\.me|discord|skype|signal|wechat|viber|dm\s+me\s+on|text\s+me\s+(?:at|on))\b/gi},
{Category:"obfuscated_contact",Score:88,Pattern:/[a-z0-9._%+-]+\s*(?:\[at\]|\(at\)|\sat\s)\s*[a-z0-9.-]+\s*(?:\[dot\]|\(dot\)|\sdot\s)\s*[a-z]{2,}/gi},
{Category:"contact_identifier",Score:85,Pattern:/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi},
{Category:"contact_identifier",Score:80,Pattern:/(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g}
]);
export const DlpSnippetMax=200;
export function ScanMessageDlp(RawText){
if(typeof RawText!=="string")throw new TypeError("DLP scan needs message text.");
let MatchedCategory=null;
let HighestScore=0;
let Redacted=RawText;
for(const Rule of DlpRules){
Rule.Pattern.lastIndex=0;
const Hit=Rule.Pattern.test(RawText);
Rule.Pattern.lastIndex=0;
if(!Hit)continue;
if(Rule.Score>HighestScore){
HighestScore=Rule.Score;
MatchedCategory=Rule.Category;
}
Redacted=Redacted.replace(Rule.Pattern,"[REDACTED]");
}
return{
IsFlagged:MatchedCategory!==null,
MatchedCategory,
RiskScore:HighestScore,
SnippetRedacted:Redacted.replace(/\s+/g," ").trim().slice(0,DlpSnippetMax)
};
}
