// import React from 'react'
import AppHeader from "./AppHeader"
import { Outlet } from "react-router"

function AppLayout() {
  return (
	<>
		<AppHeader/>
		<div>
			<Outlet/>
		</div>
	</>
  )
}

export default AppLayout
