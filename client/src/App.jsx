import { useEffect } from "react";
import { createBrowserRouter, Outlet, RouterProvider } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "react-hot-toast";
import { RecoilRoot, useSetRecoilState } from "recoil";
import { Navbar, PrivateRoute } from "./components";
import userAtom from "./atoms/userAtom";
import { ClearSession, FetchCurrentUser } from "./utils/authService";
import {
  Home,
  Footer,
  Gig,
  Gigs,
  MyGigs,
  Add,
  Orders,
  Message,
  Messages,
  Login,
  Register,
  Pay,
  Success,
  NotFound,
} from "./pages";
import Hunts from "./pages/Hunts/Hunts";
import HuntDetail from "./pages/HuntDetail/HuntDetail";
import Engagement from "./pages/Engagement/Engagement";
import Wallet from "./pages/Wallet/Wallet";
import Admin from "./pages/Admin/Admin";
import "./App.scss";

const QueryClientInstance=new QueryClient();

const Layout=()=>{
  return(
    <QueryClientProvider client={QueryClientInstance}>
      <Navbar />
      <Outlet />
      <Footer />
    </QueryClientProvider>
  );
};

const Paths=[
  {path:"/",element:<Home />},
  {path:"/gig/:_id",element:<Gig />},
  {path:"/gigs",element:<Gigs />},
  {path:"/hunts",element:<Hunts />},
  {path:"/hunts/:id",element:<HuntDetail />},
  {path:"/login",element:<Login />},
  {path:"/register",element:<Register />},
  {
    path:"/orders",
    element:(
      <PrivateRoute>
        <Orders />
      </PrivateRoute>
    ),
  },
  {
    path:"/engagements/:id",
    element:(
      <PrivateRoute>
        <Engagement />
      </PrivateRoute>
    ),
  },
  {
    path:"/wallet",
    element:(
      <PrivateRoute>
        <Wallet />
      </PrivateRoute>
    ),
  },
  {
    path:"/admin",
    element:(
      <PrivateRoute>
        <Admin />
      </PrivateRoute>
    ),
  },
  {
    path:"/organize",
    element:(
      <PrivateRoute>
        <Add />
      </PrivateRoute>
    ),
  },
  {
    path:"/my-gigs",
    element:(
      <PrivateRoute>
        <MyGigs />
      </PrivateRoute>
    ),
  },
  {
    path:"/message/:conversationID",
    element:(
      <PrivateRoute>
        <Message />
      </PrivateRoute>
    ),
  },
  {
    path:"/messages",
    element:(
      <PrivateRoute>
        <Messages />
      </PrivateRoute>
    ),
  },
  {
    path:"/pay/:_id",
    element:(
      <PrivateRoute>
        <Pay />
      </PrivateRoute>
    ),
  },
  {
    path:"/success",
    element:(
      <PrivateRoute>
        <Success />
      </PrivateRoute>
    ),
  },
  {path:"*",element:<NotFound />},
];

const Router=createBrowserRouter([
  {
    path:"/",
    element:<Layout />,
    children:Paths.map(({path,element})=>({path,element})),
  },
]);

const AuthHydrator=({children})=>{
  const SetUser=useSetRecoilState(userAtom);
  useEffect(()=>{
    const Token=localStorage.getItem("PouncersToken");
    if(!Token)return;
    FetchCurrentUser()
      .then((FreshUser)=>SetUser(FreshUser))
      .catch(()=>{
        ClearSession();
        SetUser(null);
      });
  },[SetUser]);
  return children;
};

function App(){
  return(
    <div className="App">
      <RecoilRoot>
        <AuthHydrator>
          <RouterProvider router={Router} />
          <Toaster />
        </AuthHydrator>
      </RecoilRoot>
    </div>
  );
}

export default App;