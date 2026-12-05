import path from "path";
import {fileURLToPath} from "url";
import dotenv from "dotenv";
const CurrentDir=path.dirname(fileURLToPath(import.meta.url));
dotenv.config({path:path.resolve(CurrentDir,"../../.env")});
dotenv.config({path:path.resolve(CurrentDir,"../.env")});
const RawHost=process.env.MSSQL_HOST||"127.0.0.1";
export const Env={
Port:Number(process.env.PORT||8801),
JwtSecret:process.env.JWT_SECRET||"",
ClientUrl:process.env.CLIENT_URL||"http://localhost:5173",
MssqlHost:RawHost==="localhost"?"127.0.0.1":RawHost,
MssqlPort:Number(process.env.MSSQL_PORT||1435),
MssqlDatabase:process.env.MSSQL_DATABASE||"PouncersDB",
MssqlUser:process.env.MSSQL_API_USER||"ApiRuntime",
MssqlPassword:process.env.MSSQL_API_PASSWORD||"",
MongoUri:process.env.MONGO_URI||"mongodb://127.0.0.1:27017/pouncers",
MongoDbName:process.env.MONGO_DB||"pouncers",
UploadDir:path.resolve(CurrentDir,"../uploads")
};
const Missing=["JwtSecret","MssqlPassword","MongoUri"].filter(Key=>!Env[Key]);
if(Missing.length){throw new Error(`Missing required environment variables: ${Missing.join(", ")}`);}