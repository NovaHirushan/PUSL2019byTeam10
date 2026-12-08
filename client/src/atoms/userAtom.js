import { atom } from "recoil";

const ReadStoredUser=()=>{
    try{
        const Raw=localStorage.getItem("PouncersUser");
        return Raw?JSON.parse(Raw):null;
    }catch{
        localStorage.removeItem("PouncersUser");
        return null;
    }
};

const userAtom=atom({
    key:"user",
    default:ReadStoredUser()
});

export default userAtom;