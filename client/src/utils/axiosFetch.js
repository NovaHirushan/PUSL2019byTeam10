import axios from "axios";

export const TokenKey="PouncersToken";
export const UserKey="PouncersUser";
export const SessionExpiredEvent="pouncers:session-expired";
export const NiceTryEvent="pouncers:nice-try";
const AuthPaths=["/auth/login","/auth/register"];
const StatusMessages={400:"The request was not valid.",401:"Please sign in to continue.",403:"You do not have access to this action.",404:"Not found.",409:"This action conflicts with the current state.",413:"The upload is too large.",429:"Too many requests. Try again shortly.",503:"Service temporarily unavailable."};

export const NewIdempotencyKey=()=>{
  try{
    if(globalThis.crypto?.randomUUID)return globalThis.crypto.randomUUID();
    const Bytes=globalThis.crypto.getRandomValues(new Uint8Array(16));
    return Array.from(Bytes,(Byte)=>Byte.toString(16).padStart(2,"0")).join("");
  }catch{
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2,14)}`;
  }
};

export const WithIdempotency=(Key=NewIdempotencyKey(),Config={})=>({...Config,headers:{...(Config.headers||{}),"Idempotency-Key":Key}});

export const ReadApiError=(Err)=>{
  const Data=Err?.response?.data;
  const Status=Err?.response?.status||0;
  const Details=Array.isArray(Data?.Details)?Data.Details:[];
  const DetailText=Details.map(({Field,Message})=>(Field&&Field!=="body"?`${Field}: ${Message}`:Message)).join(" ");
  const Base=typeof Data?.Error==="string"&&Data.Error.trim()?Data.Error.trim():"";
  if(Base)return DetailText?`${Base} ${DetailText}`:Base;
  if(!Err?.response)return Err?.code==="ECONNABORTED"?"The server took too long to respond.":"Cannot reach the Pouncers server.";
  return StatusMessages[Status]||"Something went wrong.";
};

const axiosFetch=axios.create({
  baseURL:import.meta.env.VITE_API_URL||"http://localhost:8801/api",
  withCredentials:true
});

axiosFetch.interceptors.request.use((Config)=>{
  const Token=localStorage.getItem(TokenKey);
  if(Token&&!Config.headers.Authorization)Config.headers.Authorization=`Bearer ${Token}`;
  if(Config.Idempotent&&!Config.headers["Idempotency-Key"])Config.headers["Idempotency-Key"]=NewIdempotencyKey();
  return Config;
});

axiosFetch.interceptors.response.use(
  (Response)=>Response,
  (Err)=>{
    const Status=Err?.response?.status||0;
    Err.Status=Status;
    Err.Code=Err?.response?.data?.Code??null;
    Err.Details=Err?.response?.data?.Details||[];
    Err.CleanMessage=ReadApiError(Err);
    if(Err.Code==="NICE_TRY")window.dispatchEvent(new Event(NiceTryEvent));
    const IsAuthCall=AuthPaths.some((Path)=>(Err?.config?.url||"").startsWith(Path));
    if(Status===401&&!IsAuthCall&&localStorage.getItem(TokenKey)){
      localStorage.removeItem(TokenKey);
      localStorage.removeItem(UserKey);
      window.dispatchEvent(new Event(SessionExpiredEvent));
    }
    return Promise.reject(Err);
  }
);

export default axiosFetch;
