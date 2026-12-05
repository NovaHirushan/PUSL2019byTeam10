import axios from "axios";

const axiosFetch=axios.create({
    baseURL:import.meta.env.VITE_API_URL||"http://localhost:5000/api",
    withCredentials:true
});

axiosFetch.interceptors.request.use((Config)=>{
    const Token=localStorage.getItem("PouncersToken");
    if(Token){
        Config.headers.Authorization=`Bearer ${Token}`;
    }
    return Config;
});

axiosFetch.interceptors.response.use(
    (Response)=>Response,
    (Err)=>{
        Err.CleanMessage=Err.response?.data?.Error||Err.message||"Something went wrong.";
        return Promise.reject(Err);
    }
);

export default axiosFetch;