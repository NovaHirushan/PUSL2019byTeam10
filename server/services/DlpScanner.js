const DlpRules=[
{Category:"direct_payment",Score:95,Pattern:/\b(paypal|venmo|zelle|cashapp|payoneer|wise\.com|usdt|bitcoin|btc|eth|crypto|wire\s+directly|pay\s+outside|direct\s+transfer)\b/gi},
{Category:"off_platform_chat",Score:90,Pattern:/\b(whatsapp|telegram|t\.me|discord|skype|signal|wechat|viber|dm\s+me\s+on|text\s+me\s+at)\b/gi},
{Category:"email",Score:85,Pattern:/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}|[a-zA-Z0-9._%+-]+\s*(\[at\]|\(at\)|\sat\s)\s*[a-zA-Z0-9.-]+\s*(\[dot\]|\(dot\)|\sdot\s)\s*[a-zA-Z]{2,})/gi},
{Category:"phone",Score:80,Pattern:/(\+?\d{1,3}[-.\s]?)?(\(?\d{3}\)?[-.\s]?)\d{3}[-.\s]?\d{4}/g}
];
export function ScanMessageDlp(RawText){
let MatchedCategory=null;
let HighestScore=0;
let Redacted=RawText;
for(const Rule of DlpRules){
if(Rule.Pattern.test(RawText)){
Rule.Pattern.lastIndex=0;
if(Rule.Score>HighestScore){
HighestScore=Rule.Score;
MatchedCategory=Rule.Category;
}
Redacted=Redacted.replace(Rule.Pattern,"[REDACTED]");
}
}
return{
IsFlagged:MatchedCategory!==null,
MatchedCategory,
RiskScore:HighestScore,
SnippetRedacted:Redacted.slice(0,295)
};
}