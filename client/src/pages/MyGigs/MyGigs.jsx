import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useRecoilValue } from "recoil";
import { userState } from "../../atoms";
import { Loader } from "../../components";
import { axiosFetch } from "../../utils";
import "./MyGigs.scss";

const MyGigs=()=>{
  const User=useRecoilValue(userState);
  const Navigate=useNavigate();

  useEffect(()=>{
    window.scrollTo(0,0);
  },[]);

  const {isLoading,error,data:MyClaws=[]}=useQuery({
    queryKey:["my-claws",User?.UserId],
    enabled:Boolean(User?.UserId),
    queryFn:async()=>{
      const Res=await axiosFetch.get("/claws");
      const AllClaws=Res.data.Claws||[];
      return AllClaws.filter((C)=>C.PouncerId===User.UserId);
    }
  });

  if(isLoading){
    return(
      <div className="myGigs">
        <div className="loader"><Loader size={35} /></div>
      </div>
    );
  }

  if(error){
    return(
      <div className="myGigs">
        <div className="container">
          <p>{error.CleanMessage||"Failed to load your Claws."}</p>
        </div>
      </div>
    );
  }

  return(
    <div className="myGigs">
      <div className="container">
        <div className="title">
          <h1>My Published Claws</h1>
          <Link to="/organize" className="link">
            <button type="button">Publish New Claw</button>
          </Link>
        </div>

        {MyClaws.length===0?(
          <p>You have not published any AI Claws yet. Click "Publish New Claw" to create your first 3-tier service.</p>
        ):(
          <table>
            <thead>
              <tr>
                <th>Domain / Specialty</th>
                <th>Title</th>
                <th>Starting Price</th>
                <th>Rating</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {MyClaws.map((Claw)=>(
                <tr
                  key={Claw.ClawId}
                  style={{cursor:"pointer"}}
                  onClick={()=>Navigate(`/gig/${Claw.ClawId}`)}
                >
                  <td>
                    <strong>{Claw.DomainCode}</strong>
                    <div style={{fontSize:"12px",color:"#64748b"}}>{Claw.SpecialtyName}</div>
                  </td>
                  <td>{Claw.Title}</td>
                  <td>${Number(Claw.StartingPriceUsd||0).toFixed(2)}</td>
                  <td>
                    {Number(Claw.BayesianRating||0)>0
                      ?`${Number(Claw.BayesianRating).toFixed(2)} ★`
                      :"New"}
                  </td>
                  <td style={{textTransform:"capitalize"}}>{Claw.ClawStatus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default MyGigs;