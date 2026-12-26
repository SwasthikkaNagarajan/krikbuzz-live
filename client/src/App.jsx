
import {
    BrowserRouter,
    Routes,
    Route,
    Link
} from "react-router-dom";

import Signup from "./pages/Signup";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import LiveMatch from "./pages/LiveMatch";

import "./App.css";

function App() {
    return (
        <BrowserRouter>
            <div className="app">

                <nav className="navbar">
                    <h2>🏏 Krikbuzz Live</h2>

                    <div>
                        <Link to="/login">Login</Link>
                        <Link to="/signup">Signup</Link>
                        <Link to="/dashboard">Dashboard</Link>
                        <Link to="/live">Live Match</Link>
                    </div>
                </nav>

                <Routes>
                    <Route path="/" element={<Login />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/signup" element={<Signup />} />
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/live" element={<LiveMatch />} />
                </Routes>

            </div>
        </BrowserRouter>
    );
}

export default App;
