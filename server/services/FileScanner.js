import fs from "fs";
import path from "path";
import crypto from "crypto";
import multer from "multer";
import {Env} from "../config/Env.js";
if(!fs.existsSync(Env.UploadDir))fs.mkdirSync(Env.UploadDir,{recursive:true});
const BlockedExts=new Set([".exe",".bat",".cmd",".ps1",".vbs",".dll",".scr",".msi",".sh"]);
const Storage=multer.diskStorage({
destination:(Req,File,Cb)=>Cb(null,Env.UploadDir),
filename:(Req,File,Cb)=>{
const SafeExt=path.extname(File.originalname).toLowerCase();
const UniqueName=`${Date.now()}_${crypto.randomBytes(6).toString("hex")}${SafeExt}`;
Cb(null,UniqueName);
}
});
export const UploadMiddleware=multer({
storage:Storage,
limits:{fileSize:25*1024*1024}
});
export async function InspectUploadedFile(FileObj){
const FilePath=FileObj.path;
const BufferData=await fs.promises.readFile(FilePath);
const Sha256Hash=crypto.createHash("sha256").update(BufferData).digest("hex");
const Ext=path.extname(FileObj.originalname).toLowerCase();
const TextPreview=BufferData.subarray(0,4096).toString("latin1");
const HasEicar=TextPreview.includes("X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR");
const HasMaliciousPickle=Ext===".pkl"&&(TextPreview.includes("os\nsystem")||TextPreview.includes("subprocess")||TextPreview.includes("eval"));
const IsInfected=BlockedExts.has(Ext)||HasEicar||HasMaliciousPickle;
return{
OriginalFileName:FileObj.originalname,
StoredFileName:FileObj.filename,
MimeType:FileObj.mimetype||"application/octet-stream",
FileSizeBytes:FileObj.size,
Sha256Hash,
ScanStatus:IsInfected?"infected":"clean"
};
}