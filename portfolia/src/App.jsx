import React from 'react';  
import "./index.css";
import {Routes,Route,BrowserRouter as Router} from 'react-router-dom';
import Navbar from './components/Navbar';

const App = () => {
    return (
        <main className="bg-slate-50">
            <Router>
                <Navbar/>
                <Routes>
                    <Route path="/" element={<div>Home</div>} />
                    <Route path="/about" element={<div>About</div>} />
                    <Route path="/contact" element={<div>Contact</div>} />
                    <Route path="/projects" element={<div>Projects</div>} />
                </Routes>
            </Router>
        </main>
    );
}
export default App;