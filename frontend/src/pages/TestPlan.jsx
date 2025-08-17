import React, { useState, useEffect } from 'react';
import './TestPlan.css';

import {
  PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer
} from 'recharts';

const TestPlan = () => {
  const [showForm, setShowForm] = useState(false);
  const [pieData, setPieData] = useState(null);

  const [planName, setPlanName] = useState('');
  const [selectedSuites, setSelectedSuites] = useState([]);
  const [availableSuites, setAvailableSuites] = useState([]);
  const [testPlans, setTestPlans] = useState([]);
  const [openPlan, setOpenPlan] = useState(null);
  const [planTestCases, setPlanTestCases] = useState({});
  const [editedRows, setEditedRows] = useState({});

  // Fetch initial data
  useEffect(() => {
    fetchTestSuites();
    fetchTestPlans();
    fetchPieChartData();
  }, []);

  const fetchTestSuites = async () => {
    try {
      const res = await fetch('http://localhost:5003/api/test-suites');
      const data = await res.json();
      setAvailableSuites(data);
    } catch (err) {
      console.error('Error fetching test suites:', err);
    }
  };

  const fetchTestPlans = async () => {
    try {
      const res = await fetch('http://localhost:5003/api/test-plans');
      const data = await res.json();
      setTestPlans(data.map(row => ({
        name: row.test_plan_name,
        suites: row.test_suites
      })));
    } catch (err) {
      console.error('Error fetching test plans:', err);
    }
  };

  const fetchPieChartData = async () => {
    try {
      const res = await fetch('http://localhost:5003/api/test-plan-pie-data');
      if (res.ok) {
        const data = await res.json();
        // Transform the data to ensure proper format for recharts
        const transformedData = {
          ...data,
          statusData: data.statusData.map(item => ({
            status: item.status,
            count: parseInt(item.count)
          })),
          resultData: data.resultData.map(item => ({
            test_result: item.test_result,
            count: parseInt(item.count)
          }))
        };
        setPieData(transformedData);
      }
    } catch (err) {
      console.error('Error fetching pie chart data:', err);
    }
  };

  const handleOpenForm = () => setShowForm(true);
  
  const handleCancel = () => {
    setShowForm(false);
    setPlanName('');
    setSelectedSuites([]);
  };

  const handleCreatePlan = async () => {
    if (!planName.trim() || selectedSuites.length === 0) {
      alert('Please enter a name and select at least one test suite.');
      return;
    }

    try {
      const response = await fetch('http://localhost:5003/api/test-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ testPlanName: planName, selectedSuites }),
      });

      const result = await response.json();
      if (!response.ok) {
        alert(`Failed to create test plan: ${result.error}`);
        return;
      }
      
      alert(result.message);
      
      // Refresh data after creating new plan
      await fetchTestPlans();
      await fetchPieChartData(); // Refresh pie chart for new plan
      handleCancel();
    } catch (err) {
      console.error('Error creating test plan:', err);
      alert('Failed to create test plan due to a network error.');
    }
  };

  const handleCheckboxChange = (e) => {
    const { value, checked } = e.target;
    setSelectedSuites(prev =>
      checked ? [...prev, value] : prev.filter(suite => suite !== value)
    );
  };

  const handleViewToggle = async (planName) => {
    if (openPlan === planName) {
      setOpenPlan(null);
      return;
    }

    if (!planTestCases[planName]) {
      try {
        const res = await fetch(`http://localhost:5003/api/test-plan/${planName}`);
        const data = await res.json();
        setPlanTestCases(prev => ({ ...prev, [planName]: data }));
      } catch (err) {
        alert('Could not fetch test cases for ' + planName);
        return;
      }
    }

    setOpenPlan(planName);
  };

  const handleFieldChange = (plan, testCaseId, field, value) => {
    setPlanTestCases(prev => ({
      ...prev,
      [plan]: prev[plan].map(row =>
        row.testcase_id === testCaseId ? { ...row, [field]: value } : row
      )
    }));

    setEditedRows(prev => ({
      ...prev,
      [plan]: {
        ...(prev[plan] || {}),
        [testCaseId]: {
          ...(prev[plan]?.[testCaseId] || {}),
          [field]: value
        }
      }
    }));
  };

  const handleSaveChanges = async (planName) => {
    const updates = editedRows[planName];
    if (!updates) {
      alert('No changes to save.');
      return;
    }

    const tableName = planName.toLowerCase().replace(/[^a-z0-9_]/g, '_');

    try {
      for (const [testcaseId, changes] of Object.entries(updates)) {
        await fetch(`http://localhost:5003/api/test-plan/${tableName}/${testcaseId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(changes)
        });
      }

      alert('Changes saved.');
      
      // Clear edited rows for this plan
      setEditedRows(prev => {
        const newEdits = { ...prev };
        delete newEdits[planName];
        return newEdits;
      });

      // Refresh pie chart data if we saved changes to the current plan
      if (pieData && pieData.testPlanName === planName) {
        await fetchPieChartData();
      }
    } catch (err) {
      alert('Failed to save changes.');
      console.error(err);
    }
  };

  // Define colors for the pie charts - matching your exact enum values
  const statusColors = {
    'new': '#FF6B6B',           // Red for new
    'in progress': '#4ECDC4',   // Teal for in progress  
    'completed': '#2ECC71',     // Green for completed
    'needs-retest': '#F39C12'   // Orange for needs-retest
  };

  const resultColors = {
    'not-tested': '#95A5A6',    // Gray for not-tested
    'pass': '#27AE60',          // Green for pass
    'fail': '#E74C3C'           // Red for fail
  };

  return (
    <div className="master-table-container">
      <h1>TEST PLANS</h1>

      <button className="action-button" onClick={handleOpenForm}>CREATE TEST PLAN</button>

      {showForm && (
        <div className="test-plan-form">
          <h2>Create New Test Plan</h2>
          <label>Test Plan Name</label>
          <input 
            type="text" 
            value={planName} 
            onChange={e => setPlanName(e.target.value)} 
            placeholder="Enter test plan name"
          />

          <label>Select Test Suites</label>
          <div className="checkbox-group">
            {availableSuites.map((suite) => (
              <label key={suite}>
                <input
                  type="checkbox"
                  value={suite}
                  checked={selectedSuites.includes(suite)}
                  onChange={handleCheckboxChange}
                />
                {suite}
              </label>
            ))}
          </div>

          <div className="button-group">
            <button className="create-btn" onClick={handleCreatePlan}>Create</button>
            <button className="cancel-btn" onClick={handleCancel}>Cancel</button>
          </div>
        </div>
      )}

      {/* PIE CHARTS SECTION */}
      {pieData && pieData.statusData && pieData.resultData && (
        <div className="pie-chart-container">
          <h3>Current Test Plan: {pieData.testPlanName}</h3>
          <div className="charts">
            
            {/* STATUS PIE CHART */}
            <div className="chart-section">
              <h4>Test Case Status Distribution</h4>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={pieData.statusData}
                    dataKey="count"
                    nameKey="status"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={({status, count}) => `${status}: ${count}`}
                  >
                    {pieData.statusData.map((entry, index) => (
                      <Cell 
                        key={`cell-status-${index}`} 
                        fill={statusColors[entry.status] || '#8884d8'} 
                      />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value, name) => [value, name]} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>

            {/* TEST RESULT PIE CHART */}
            <div className="chart-section">
              <h4>Test Result Distribution</h4>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={pieData.resultData}
                    dataKey="count"
                    nameKey="test_result"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={({test_result, count}) => `${test_result}: ${count}`}
                  >
                    {pieData.resultData.map((entry, index) => (
                      <Cell 
                        key={`cell-result-${index}`} 
                        fill={resultColors[entry.test_result] || '#82ca9d'} 
                      />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value, name) => [value, name]} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>

          </div>
        </div>
      )}

      {/* TEST PLANS LIST */}
      {testPlans.map((plan, index) => (
        <div key={index} className="test-suite-group">
          <button className="dropdown-toggle" onClick={() => handleViewToggle(plan.name)}>
            {plan.name} — [{Array.isArray(plan.suites) ? plan.suites.join(', ') : 'No Suites'}]
          </button>

          {openPlan === plan.name && (
            <div className="plan-details">
              <button className="save-btn" onClick={() => handleSaveChanges(plan.name)}>
                Save Changes
              </button>

              {planTestCases[plan.name]?.length > 0 ? (
                <table className="test-case-table">
                  <thead>
                    <tr>
                      {Object.keys(planTestCases[plan.name][0]).map((key) => (
                        <th key={key}>{key.replace(/_/g, ' ').toUpperCase()}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {planTestCases[plan.name].map((row, i) => (
                      <tr key={i}>
                        {Object.entries(row).map(([key, val]) => (
                          <td key={key}>
                            {key === 'test_result' ? (
                              <select
                                value={val || 'not-tested'}
                                onChange={(e) =>
                                  handleFieldChange(plan.name, row.testcase_id, 'test_result', e.target.value)
                                }
                              >
                                <option value="not-tested">not-tested</option>
                                <option value="pass">pass</option>
                                <option value="fail">fail</option>
                              </select>
                            ) : key === 'status' ? (
                              <select
                                value={val || 'new'}
                                onChange={(e) =>
                                  handleFieldChange(plan.name, row.testcase_id, 'status', e.target.value)
                                }
                              >
                                <option value="new">new</option>
                                <option value="in progress">in progress</option>
                                <option value="completed">completed</option>
                                <option value="needs-retest">needs-retest</option>
                              </select>
                            ) : (
                              val
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p>No test cases found in this plan.</p>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

export default TestPlan;