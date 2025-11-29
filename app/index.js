//app/index.js
import { getAuth } from "firebase/auth";
import WelcomeScreen from "./welcomescreen";

const auth = getAuth();
auth.signOut();
export default function Index() {
  return <WelcomeScreen />;
}
