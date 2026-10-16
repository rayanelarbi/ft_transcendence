import { peerlyRegisterMascot, peerlyIcon } from '../assets/index.ts';
import { Link } from 'react-router';
import IntraAuthButton from '../components/IntraAuthButton';
import LabelInput from '../components/labelInput.tsx';

function Register() {
	return <>
		<div className="flex max-h-screen">

			<div id="bgLeft" className="card w-1/2 min-h-screen bg-base-200">
				<div className='h-2/3 flex items-center justify-center'>
					<img id="pear" src={peerlyRegisterMascot} alt="Logo par defaut" className='max-w-full max-h-full ' />
				</div>
				<div className='h-1/3 flex flex-col justify-end pb-4 ps-6'>
					<h2 className="text-4xl" id="slogan1">FROM</h2>
					<h2 className="text-6xl" id="slogan2">PEER</h2>
					<h2 className="text-8xl" id="slogan3">TO PE<span className='text-primary'>A</span>R<span className='text-primary'>.</span></h2>
					<p id="Description">text secondaire ..........</p>
				</div>
			</div>
			<div id="bgRight" className="w-1/2 min-h-screen bg-base-100 flex flex-col items-center justify-center">
				<div id="loginCard" className="card w-3/4 flex flex-col rounded-lg bg-base-200 text-base-content">
					<div className="card-body p-2  flex flex-col items-center">
						<img id="logo"
							src={peerlyIcon}
							alt="Notre joli petit logo poire"
							className="w-30 h-30 ">
							</img>
						<h1 className='text-6xl' id="Sign in / Sign up">Sign up</h1>
						<p id="Message" className="text-gray-400">Welcome back my little pear</p>
					</div>
					<form className="flex flex-col p-10 gap-y-4">
						<LabelInput label="Username" placeholder='John Doe' value=""/>
						<LabelInput label="Email" placeholder='your.email@example.com' value=""/>
						<LabelInput label="Password" placeholder="Enter your password here" password={true} value=""/>
						<LabelInput label="Confirm Password" placeholder="Confirm your password" password={true} value=""/>
						<button id="connect" className="btn btn-primary">Connect</button>
						<IntraAuthButton />
					</form>
					<div className="flex flex-col items-center pb-8">
						<a id="forgotten">Forgot password?</a>
						<div className='flex-row'>
							<a id="register">New on Peerly? </a>
							<Link to="/" className='text-primary'>Sign in</Link>
						</div>
					</div>
				</div>
			</div>
		</div>
	</>
}

export default Register
