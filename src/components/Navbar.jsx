import { NavLink } from "react-router-dom";

const Navbar = () => {
    return (
        <nav className="bg-white shadow-md">
            <div className="container mx-auto px-4">
                <div className="flex justify-between items-center">
                    <div className="text-xl font-bold text-blue-600">Portfolio</div>
                    <div className="space-x-4">
                        <NavLink to="/" className={({ isActive }) => isActive ? "text-blue-600" : "text-gray-700"}>Home</NavLink>
                        <NavLink to="/about" className={({ isActive }) => isActive ? "text-blue-600" : "text-gray-700"}>About</NavLink>
                        <NavLink to="/contact" className={({ isActive }) => isActive ? "text-blue-600" : "text-gray-700"}>Contact</NavLink>
                        <NavLink to="/projects" className={({ isActive }) => isActive ? "text-blue-600" : "text-gray-700"}>Projects</NavLink>
                    </div>
                </div>
            </div>
        </nav>
    );
}

export default Navbar;