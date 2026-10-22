import { createBrowserRouter } from "react-router";
import Login from '../pages/login.tsx'
import Register from '../pages/register.tsx'
import ForgotPassword from "../pages/forgotPassword.tsx";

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
	}
])
