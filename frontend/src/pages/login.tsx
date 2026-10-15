import { peerlyDefaultLogo, peerlyIcon, ftIcon } from '../assets/index.ts';
import { Link } from 'react-router';
import Conf from '../config.ts';

function Login() {


	return <>
		<div className="flex max-h-screen">
			<div id="bgLeft" className="w-1/2 min-h-screen bg-[#031B13] flex flex-col items-center justify-center">
				<div id="loginCard" className="card w-3/4 flex flex-col rounded-lg bg-[#09291D] text-white">
					<div className="card-body p-2  flex flex-col items-center">
						<img id="logo"
							src={peerlyIcon}
							alt="Notre joli petit logo poire"
							className="w-30 h-30 ">
							</img>
						<h1 className='text-6xl' id="Sign in / Sign up">Sign in</h1>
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
						<button id="connect" className="btn btn-primary">Connect</button>
						<button
							onClick={(e) => {
								e.preventDefault();
								window.location.href = Conf.BACKEND_URL + "/auth/intra"
							}}
							className="btn btn-secondary">
							<img className="fill-current w-6 h-6 mr-2" src={ftIcon} alt="Intra logo" />
							Continue with intra
						</button>
					</form>
					
					<div className="flex flex-col items-center pb-8">
						<a id="forgotten">Forgot password?</a>
						<a id="register">New on Peerly?</a>
						<Link to="/register" className='text-primary'>Register</Link>
					</div>
				</div>
			</div>
			<div id="bgRight" className="card w-1/2 min-h-screen bg-[#09291D]">
				<div className='h-2/3 flex items-center justify-center'>
					<img id="pear" src={peerlyDefaultLogo} alt="Logo par defaut" className='max-w-full max-h-full ' />
				</div>

				<h2 className="text-6xl" id="slogan1">FROM</h2>
				<h2 className="text-6xl" id="slogan2">PEER</h2>
				<h2 className="text-6xl" id="slogan3">TO PE<span className='text-primary'>A</span>R<span className='text-primary'>.</span></h2>
				<p id="Description">text secondaire ..........</p>
			</div>
		</div>
	</>
}

export default Login
