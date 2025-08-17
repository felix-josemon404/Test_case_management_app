import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './AddTestCases.css';

const AddTestCases = () => {
  const [formData, setFormData] = useState({
    test_scenario_id: '',
    test_scenario: '',
    testcase_description: '',
    prerequisite: '',
    steps_to_reproduce: '',
    expected_result: '',
    test_suite: ''
  });

  const [testSuites, setTestSuites] = useState([]);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(false);
  
  const navigate = useNavigate();

  // Fetch existing test suites for dropdown
  useEffect(() => {
    const fetchTestSuites = async () => {
      try {
        // First fetch all test cases
        const response = await fetch('http://localhost:5000/api/test-cases');
        if (!response.ok) throw new Error('Failed to fetch test cases');
        const allCasesData = await response.json();
        
        // Extract unique test suites
        const uniqueSuites = [...new Set(allCasesData
          .map(testCase => testCase.test_suite)
          .filter(suite => suite !== null && suite !== '')
        )];
        
        setTestSuites(uniqueSuites);
      } catch (err) {
        console.error('Error fetching test suites:', err);
        setErrorMessage('Failed to load test suites');
      }
    };
    
    fetchTestSuites();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage('');
    
    try {
      const response = await fetch('http://localhost:5000/api/test-cases', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });
      
      if (!response.ok) {
        throw new Error('Failed to add test case');
      }
      
      const result = await response.json();
      console.log('Added test case:', result);
      
      setSuccessMessage('New Test case added Successfully');
      setFormData({
        test_scenario_id: '',
        test_scenario: '',
        testcase_description: '',
        prerequisite: '',
        steps_to_reproduce: '',
        expected_result: '',
        test_suite: ''
      });
      
      setTimeout(() => {
        navigate('/dashboard');
      }, 2000);
    } catch (err) {
      console.error('Error adding test case:', err);
      setErrorMessage('Failed to add test case: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="add-container">
      <div className="form-content">
        <div className="header">
          <h2>ADD TEST CASES</h2>
        </div>

        <form className="testcase-form" onSubmit={handleSubmit}>
          <h3>ADD TEST CASE</h3>
          
          {errorMessage && <p className="error-message">{errorMessage}</p>}

          <label>
            Test Scenario ID:
            <input 
              type="text" 
              name="test_scenario_id" 
              value={formData.test_scenario_id} 
              onChange={handleChange}
              required 
            />
          </label>

          <label>
            Test Scenario:
            <input 
              type="text" 
              name="test_scenario" 
              value={formData.test_scenario} 
              onChange={handleChange}
              required 
            />
          </label>

          <label>
            Test Case Description:
            <textarea 
              name="testcase_description" 
              value={formData.testcase_description} 
              onChange={handleChange}
              required 
            />
          </label>

          <label>
            Test Suite:
            <select 
              name="test_suite" 
              value={formData.test_suite} 
              onChange={handleChange}
              required
            >
              <option value="">Select a Test Suite</option>
              {testSuites.map(suite => (
                <option key={suite} value={suite}>{suite}</option>
              ))}
              <option value="new">+ Add New Test Suite</option>
            </select>
          </label>
          
          {formData.test_suite === 'new' && (
            <label style={{ gridColumn: 'span 2' }}>
              New Test Suite Name:
              <input 
                  type="text" 
                  name="test_suite"
                  value={formData.test_suite === 'new' ? '' : formData.test_suite}
                  onChange={(e) => setFormData(prev => ({...prev, test_suite: e.target.value}))}
                  placeholder="Enter new test suite name"
                  required 
               />
              </label>
            )}


          <label>
            Prerequisite:
            <textarea 
              name="prerequisite" 
              value={formData.prerequisite} 
              onChange={handleChange} 
            />
          </label>

          <label>
            Steps to Reproduce:
            <textarea 
              name="steps_to_reproduce" 
              value={formData.steps_to_reproduce} 
              onChange={handleChange}
              required 
            />
          </label>

          <label>
            Expected Result:
            <textarea 
              name="expected_result" 
              value={formData.expected_result} 
              onChange={handleChange}
              required 
            />
          </label>

          <button className="submit-button" type="submit" disabled={loading}>
            {loading ? 'ADDING...' : 'ADD'}
          </button>

          {successMessage && <p className="success-message">{successMessage}</p>}
        </form>
      </div>
    </div>
  );
};

export default AddTestCases;