import axiosFetch,{TokenKey,UserKey} from "./axiosFetch";

const RoleFlags=[["Client","IsClient"],["Pouncer","IsPouncer"],["Admin","IsAdmin"],["Manager","IsManager"]];

export const NormalizeUser=(Raw)=>{
  if(!Raw||!Raw.UserId)return null;
  const Listed=Array.isArray(Raw.Roles)?Raw.Roles:[];
  const Roles=RoleFlags.filter(([Role,Flag])=>Listed.includes(Role)||Raw[Flag]===true).map(([Role])=>Role);
  const Flags=Object.fromEntries(RoleFlags.map(([Role,Flag])=>[Flag,Roles.includes(Role)]));
  const Available=Number(Raw.AvailableBalance??Raw.AvailableBalanceUsd??0);
  return {...Raw,Roles,...Flags,StaffRole:Flags.IsAdmin?Raw.StaffRole||null:null,AvailableBalance:Available,AvailableBalanceUsd:Available};
};

export const HasRole=(User,Role)=>Boolean(User?.Roles?.includes(Role));

export const SaveSession=(Token,User)=>{
  if(Token)localStorage.setItem(TokenKey,Token);
  const Clean=NormalizeUser(User);
  if(Clean)localStorage.setItem(UserKey,JSON.stringify(Clean));
  return Clean;
};

export const ClearSession=()=>{
  localStorage.removeItem(TokenKey);
  localStorage.removeItem(UserKey);
};

export const RegisterUser=async(FormValues)=>{
  const {data}=await axiosFetch.post("/auth/register",{
    Email:FormValues.Email,
    Password:FormValues.Password,
    DisplayName:FormValues.DisplayName,
    CountryCode:(FormValues.CountryCode||"US").toUpperCase(),
    AnalyticsConsent:Boolean(FormValues.AnalyticsConsent),
    MarketingConsent:Boolean(FormValues.MarketingConsent)
  });
  if(!data?.Token||!data?.User)throw new Error("Registration response is missing the session.");
  return {Token:data.Token,User:SaveSession(data.Token,data.User)};
};

export const LoginUser=async(Email,Password)=>{
  const {data}=await axiosFetch.post("/auth/login",{Email,Password});
  if(!data?.Token||!data?.User)throw new Error("Login response is missing the session.");
  return {Token:data.Token,User:SaveSession(data.Token,data.User)};
};

export const FetchCurrentUser=async()=>{
  const {data}=await axiosFetch.get("/auth/me");
  if(!data?.User)throw new Error("Session is no longer valid.");
  return SaveSession(data.Token,data.User);
};

export const ActivatePouncerProfile=async(FormValues)=>{
  const UserId=Number(FormValues.UserId);
  if(!Number.isInteger(UserId)||UserId<1)throw Object.assign(new Error("Pouncer activation is done by an Admin."),{CleanMessage:"Pouncer activation is done by an Admin."});
  const {data}=await axiosFetch.post("/auth/activate-pouncer",{
    UserId,
    Headline:FormValues.Headline,
    Bio:FormValues.Bio||null,
    ComputeTier:FormValues.ComputeTier||"none",
    GithubUrl:FormValues.GithubUrl||FormValues.GitHubUrl||null,
    HuggingfaceUrl:FormValues.HuggingfaceUrl||FormValues.HuggingFaceUrl||null
  });
  return data?.PouncerSummary||null;
};

export const LogoutUser=async()=>{
  try{
    await axiosFetch.post("/auth/logout");
  }finally{
    ClearSession();
  }
};
