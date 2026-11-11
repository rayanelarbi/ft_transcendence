import { Outlet } from "react-router";
import AppHeader from "./AppHeader";

function AppLayout() {
  return (
    <>
      <AppHeader />
      <div className="pb-20 lg:pb-0">
        <Outlet />
      </div>
    </>
  );
}

export default AppLayout;
