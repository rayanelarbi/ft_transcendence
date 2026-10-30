import { createBrowserRouter } from "react-router";
import Login from '../pages/login.tsx'
import Register from '../pages/register.tsx'
import ForgotPassword from "../pages/forgotPassword.tsx";
import HomePage from '../pages/homePage.tsx'
import UnauthorizedPage from '../pages/UnauthorizedPage.tsx'

export const router = createBrowserRouter([
	{
		path: '/register',
		element: <Register/>
	},

	{
		path: '/',
		element: <Login/>
	},

	{
		path: '/forgot-password',
		element: <ForgotPassword/>
	},

	{
		path: '/home',
		element: <HomePage/>
	},

	{
		path: '/401',
		element: <UnauthorizedPage/>
	}
])
