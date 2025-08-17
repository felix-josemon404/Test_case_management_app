import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import MasterTable from './pages/MasterTable.jsx';
import AddTestCases from './pages/AddTestCases.jsx';
import TestPlan from './pages/TestPlan.jsx';
import Sidebar from './pages/Sidebar.jsx';
import './App.css';

const App = () => {
  return (
    <Router>
      <div className="app-container">
        <Sidebar />
        <div className="main-content">
          <Routes>
            <Route path="/dashboard" element={<MasterTable />} />
            <Route path="/add-test-cases" element={<AddTestCases />} />
            <Route path="/test-plan" element={<TestPlan />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </div>
      </div>
    </Router>
  );
};

export default App;
