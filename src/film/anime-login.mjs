import {initializeApp} from 'firebase/app'
import {getAuth,signInWithPopup,GoogleAuthProvider} from 'firebase/auth'
import config from '../../firebase-applet-config.json'
const auth=getAuth(initializeApp(config))
export async function token(){
 await auth.authStateReady()
 const user=auth.currentUser||(await signInWithPopup(auth,new GoogleAuthProvider())).user
 return user.getIdToken()
}
