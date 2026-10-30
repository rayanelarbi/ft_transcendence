import { createBrowserRouter } from "react-router";
import Login from '../pages/login.tsx'
import Register from '../pages/register.tsx'
import ForgotPassword from "../pages/forgotPassword.tsx";
import HomePage from '../pages/homePage.tsx'
import UnauthorizedPage from '../pages/UnauthorizedPage.tsx'
import Chat from '../pages/chat.tsx'
import Friends from "../pages/friends.tsx";
import Planner from "../pages/planner.tsx";
import Profile from "../pages/profile.tsx";
import Settings from "../pages/settings.tsx";
import AppLayout from "../components/AppLayout.tsx";

export const router = createBrowserRouter([
	{
		path: '/register',
		element: <Register/>
	},

	{
		path: '/login',
		element: <Login/>
	},

	{
		path: '/forgot-password',
		element: <ForgotPassword/>
	},


	{
		element: <AppLayout/>,
		children: [
			{
				path: '/',
				element: <HomePage/>
			},

			{
				path: '/chat',
				element: <Chat/>
			},

			{
				path: '/friends',
				element: <Friends/>
			},

			{
				path: '/planner',
				element: <Planner/>
			},

			{
				path: '/profile',
				element: <Profile/>
			},

			{
				path: '/settings',
				element: <Settings/>
			},
		]
	},



	{
		path: '/401',
		element: <UnauthorizedPage/>
	}
])
