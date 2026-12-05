import axiosFetch from "./axiosFetch";

export const SaveSession=(Token,User)=>{
    if(Token)localStorage.setItem("PouncersToken",Token);
    if(User)localStorage.setItem("PouncersUser",JSON.stringify(User));
};

export const ClearSession=()=>{
    localStorage.removeItem("PouncersToken");
    localStorage.removeItem("PouncersUser");
};

export const RegisterUser=async(FormValues)=>{
    const {data}=await axiosFetch.post("/auth/register",{
        Email:FormValues.Email,
        Password:FormValues.Password,
        DisplayName:FormValues.DisplayName,
        CountryCode:(FormValues.CountryCode||"US").toUpperCase(),
        IsClient:FormValues.IsClient??true,
        IsPouncer:FormValues.IsPouncer??false,
        AnalyticsConsent:FormValues.AnalyticsConsent??false
    });
    SaveSession(data.Token,data.User);
    return data;
};

export const LoginUser=async(Email,Password)=>{
    const {data}=await axiosFetch.post("/auth/login",{Email,Password});
    SaveSession(data.Token,data.User);
    return data;
};

export const FetchCurrentUser=async()=>{
    const {data}=await axiosFetch.get("/auth/me");
    if(data.User){
        const MergedUser={...data.User,PouncerSummary:data.PouncerSummary||null};
        localStorage.setItem("PouncersUser",JSON.stringify(MergedUser));
        return MergedUser;
    }
    return null;
};

export const ActivatePouncerProfile=async(FormValues)=>{
    const {data}=await axiosFetch.post("/auth/activate-pouncer",{
        Headline:FormValues.Headline,
        Bio:FormValues.Bio,
        HourlyRateUsd:Number(FormValues.HourlyRateUsd),
        GitHubUrl:FormValues.GitHubUrl||null,
        HuggingFaceUrl:FormValues.HuggingFaceUrl||null
    });
    const MergedUser={...data.User,PouncerSummary:data.PouncerSummary||null};
    SaveSession(data.Token,MergedUser);
    return MergedUser;
};

export const LogoutUser=async()=>{
    await axiosFetch.post("/auth/logout");
    ClearSession();
};