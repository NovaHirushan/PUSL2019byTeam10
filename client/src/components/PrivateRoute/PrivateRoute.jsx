import { Navigate, useLocation } from "react-router-dom";
import { useRecoilValue } from "recoil";
import { userState } from "../../atoms";

const PrivateRoute=({children})=>{
  const User=useRecoilValue(userState);
  const Token=localStorage.getItem("PouncersToken");
  const {pathname}=useLocation();

  return User&&Token?(
    children
  ):(
    <Navigate to="/login" state={{from:pathname}} replace />
  );
};

export default PrivateRoute;