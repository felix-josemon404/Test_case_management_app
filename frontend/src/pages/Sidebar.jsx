import { NavLink } from 'react-router-dom';
import './Sidebar.css';
import { useState } from 'react';

const Sidebar = () => {
  const [collapsed, setCollapsed] = useState(false);

  const toggleSidebar = () => {
    setCollapsed(!collapsed);
  };

  return (
    <div className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-header">
        <div className="user-info">
          <span className="user-icon">👤</span>
          {!collapsed && <span className="username">Username</span>}
        </div>
        <button className="collapse-button" onClick={toggleSidebar}>
          {collapsed ? '➤' : '◀'}
        </button>
      </div>

      <nav>
        <ul>
          <li>
            <NavLink to="/dashboard" className={({ isActive }) => (isActive ? 'active' : '')}>
              <span>Master Table</span>
            </NavLink>
          </li>
          <li>
            <NavLink to="/test-plan" className={({ isActive }) => (isActive ? 'active' : '')}>
              <span>Test Plan</span>
            </NavLink>
          </li>
          <li>
            <NavLink to="/add-test-cases" className={({ isActive }) => (isActive ? 'active' : '')}>
              <span>Add Test Cases</span>
            </NavLink>
          </li>
        </ul>
      </nav>
    </div>
  );
};

export default Sidebar;
