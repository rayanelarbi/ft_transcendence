import { peerlyDefaultLogo, peerlyIcon, peerlyRegisterMascot } from '../assets/index.ts'

function Login() {


	return <>
		<div className="flex">
			<div id="bgLeft" className="w-1/2 min-h-screen bg-[#031B13] flex flex-col items-center justify-center">
				<div id="loginCard" className="w-3/4 flex flex-col rounded-lg bg-[#09291D] text-white">
					<div className="p-2  flex flex-col items-center">
						<img id="logo"
							src={peerlyIcon}
							alt="Notre joli petit logo poire"
							className="w-30 h-30 ">
							</img>
						<h1 id="Sign in / Sign up">Sign in</h1>
						<p id="Message" className="text-gray-400">Welcome back my little pear</p>
					</div>
					<form className="flex flex-col p-10">
						<label>Email adress</label>
						<input id="mail"
							placeholder='your.email@adress.com'
							className="bg-[#123C2B] rounded-md p-2"
						></input>
						<label>Password</label>
						<input id="password"
							placeholder='Enter your password'
							className="bg-[#123C2B] rounded-md p-2"
							></input>
						<button id="connect" className="bg-[#42DE7B] rounded-md p-2">Connect</button>
						<button id="Oauth" className="bg-green-300 rounded-md p-2">Continue with intra</button>
					</form>
					<div className="flex flex-col items-center pb-8">
						<a id="forgotten">Forgot password?</a>
						<a id="register">New on Peerly? Register</a>
					</div>
				</div>
			</div>
			<div id="bgRight" className="w-1/2 min-h-screen bg-[#09291D]">
				<img id="pear" src={peerlyDefaultLogo} alt="Logo par defaut" className='' />
				<p id="slogan1">FROM</p>
				<p id="slogan2">PEER</p>
				<p id="slogan3">TO PEAR.</p>
				<p id="Description">text secondaire ..........</p>
			</div>
		</div>
	</>
}

export default Login
