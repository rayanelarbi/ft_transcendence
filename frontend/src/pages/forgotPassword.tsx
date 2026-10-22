// import React from 'react'
import { Link } from 'react-router'

function forgotPassword() {
	return (
	<div className='flex flex-col'>
		<Link to="/register" className='link link-primary'>Register</Link>
		<Link to="/" className='link link-primary'>Sign In</Link>
	</div>
	)
}

export default forgotPassword
