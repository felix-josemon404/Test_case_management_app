const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

// Initialize Express app
const app = express();
const PORT = 5000;

// Configure CORS
app.use(cors({
  origin: '*',
  credentials: true
}));

// Middleware
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// PostgreSQL connection - using the credentials from your DB dump
const pool = new Pool({
  user: 'miphi',
  host: 'localhost',
  database: 'testing',
  password: 'miphi@123',
  port: 5432
});

// Test database connection
pool.connect()
  .then(() => console.log('Database connected successfully'))
  .catch(err => console.error('Database connection error:', err));
// Create test_plans table if it doesn't exist

// API
app.get('/api/test-suites', async (req, res) => {
  try {
    const result = await pool.query('SELECT DISTINCT test_suite FROM master_table WHERE test_suite IS NOT NULL');
    const suites = result.rows.map(row => row.test_suite);
    res.json(suites);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch test suites' });
  }
});

// GET all test cases from master_table
app.get('/api/test-cases', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM master_table ');
    console.log("hrellohgyg");
    console.log(result);
    res.json(result.rows); // ✅ Just return the array directly
  } catch (error) {
    res.status(500).json({ message: 'Error fetching test cases', error: error.message });
  }
});


// create new test_plan

// test_plan_function
app.post('/api/test-plan', async (req, res) => {
  const { testPlanName, selectedSuites } = req.body;

  if (!testPlanName || !Array.isArray(selectedSuites) || selectedSuites.length === 0) {
    return res.status(400).json({ error: 'Test plan name and at least one test suite are required.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Step 1: Check number of existing test plans
    const { rows } = await client.query(`
      SELECT test_plan_name FROM test_plan_registry ORDER BY test_plan_name ASC
    `);

    if (rows.length >= 25) {
      const oldestPlanName = rows[0].test_plan_name;
      const oldestTable = oldestPlanName.toLowerCase().replace(/[^a-z0-9_]/g, '_');
      const filePath = path.join(__dirname, `${oldestTable}.csv`);

      // Export to CSV
      const exportQuery = `COPY ${oldestTable} TO '${filePath}' DELIMITER ',' CSV HEADER`;
      await client.query(exportQuery);

      // Drop the table
      await client.query(`DROP TABLE IF EXISTS ${oldestTable}`);

      // Remove from registry
      await client.query(`DELETE FROM test_plan_registry WHERE test_plan_name = $1`, [oldestPlanName]);

      console.log(`Oldest test plan '${oldestPlanName}' archived to CSV and deleted.`);
    }

    // Step 2: Insert into registry
    await client.query(
      `INSERT INTO test_plan_registry (test_plan_name, test_suites) VALUES ($1, $2)`,
      [testPlanName, selectedSuites]
    );

    // Step 3: Create new table
    const newTableName = testPlanName.toLowerCase().replace(/[^a-z0-9_]/g, '_');

    await client.query(`
      CREATE TABLE IF NOT EXISTS ${newTableName} (LIKE master_table INCLUDING ALL)
    `);
      await client.query(`
      ALTER TABLE ${newTableName}
      ADD COLUMN IF NOT EXISTS assigned_to TEXT[]
    `);
    
    // Step 4: Populate with selected suites
    await client.query(
      `INSERT INTO ${newTableName}
       SELECT * FROM master_table
       WHERE test_suite = ANY($1)`,
      [selectedSuites]
    );

     await client.query(
  `UPDATE ${newTableName}
   SET test_result = 'not-tested',
       status = 'new'`
);

    await client.query('COMMIT');
    res.status(201).json({ message: 'Test plan created successfully.' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error creating test plan:', err);
    res.status(500).json({ error: 'Failed to create test plan.' });
  } finally {
    client.release();
  }
});
// get test_plans

// Get all test plans from test_plan_registry
app.get('/api/test-plans', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM test_plan_registry ORDER BY test_plan_name ASC');
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching test plans:', err);
    res.status(500).json({ error: 'Failed to fetch test plans' });
  }
});

// Get all test cases for a specific test plan table
app.get('/api/test-plan/:name', async (req, res) => {
  const tableName = req.params.name.toLowerCase().replace(/[^a-z0-9_]/g, '_');

  try {
    const result = await pool.query(`SELECT * FROM ${tableName}`);
    res.json(result.rows);
  } catch (err) {
    console.error(`Error fetching data from test plan '${tableName}':`, err);
    res.status(500).json({ error: `Failed to fetch data from ${tableName}` });
  }
});

// PUT: update status or test_result in specific test plan table
app.put('/api/test-plan/:table/:id', async (req, res) => {
  const { table, id } = req.params;
  const { test_result, status } = req.body;

  try {
    const result = await pool.query(
      `UPDATE ${table} SET 
         test_result = COALESCE($1, test_result),
         status = COALESCE($2, status)
       WHERE testcase_id = $3 RETURNING *`,
      [test_result, status, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Test case not found' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Failed to update test case:', err);
    res.status(500).json({ error: 'Failed to update test case' });
  }
});

// checks table

app.get('/api/check-table', async (req, res) => {
  try {
    // Check if table exists
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'master_table'
      );
    `);
    
    const tableExists = tableCheck.rows[0].exists;
    console.log('Table exists:', tableExists);
    
    if (tableExists) {
      // Check if table has data
      const countResult = await pool.query('SELECT COUNT(*) FROM master_table');
      const rowCount = parseInt(countResult.rows[0].count);
      console.log('Row count:', rowCount);
      
      res.json({
        tableExists,
        rowCount
      });
    } else {
      res.json({
        tableExists,
        rowCount: 0
      });
    }
  } catch (error) {
    console.error('Error checking table:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST new test case to master_table
app.post('/api/test-cases', async (req, res) => {
  try {
    console.log('POST request received for /api/test-cases');
    console.log('Request body:', req.body);
    
    const {
      test_scenario_id,
      test_scenario,
      testcase_description,
      prerequisite,
      steps_to_reproduce,
      expected_result,
      test_suite,
      status = 'new',
      test_result = 'not-tested',
      comments
    } = req.body;
    
    // Insert into master_table, letting the database generate s_no and testcase_id via sequence/trigger
    const result = await pool.query(
      `INSERT INTO master_table 
        (test_scenario_id, test_scenario, testcase_description, 
        prerequisite, steps_to_reproduce, expected_result, test_suite, 
        status, test_result, comments)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [test_scenario_id, test_scenario, testcase_description,
      prerequisite, steps_to_reproduce, expected_result, test_suite,
      status, test_result, comments]
    );
    
    console.log('Test case created:', result.rows[0]);
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating test case:', error);
    
    // Handle duplicate key error
    if (error.code === '23505') {
      return res.status(400).json({ 
        message: 'Test case with this ID already exists', 
        error: error.message 
      });
    }
    
    res.status(500).json({ 
      message: 'Server error while creating test case', 
      error: error.message 
    });
  }
});

// PUT update test case status
app.put('/api/test-cases/:id/status', async (req, res) => {
  try {
    console.log(`PUT request received for /api/test-cases/${req.params.id}/status`);
    console.log('Request body:', req.body);
    
    const { status, test_result, comments } = req.body;
    
    const result = await pool.query(
      `UPDATE master_table 
       SET status = $1, 
          test_result = $2, 
          comments = $3
      WHERE testcase_id = $4
       RETURNING *`,
      [status, test_result, comments, req.params.id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Test case not found' });
    }
    
    console.log('Test case updated:', result.rows[0]);
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating test case status:', error);
    res.status(500).json({ 
      message: 'Server error while updating test case status', 
      error: error.message 
    });
  }
});

// pie charty
// GET pie chart data for the latest test plan
app.get('/api/test-plan-pie-data', async (req, res) => {
  try {
    const registry = await pool.query(
      `SELECT test_plan_name FROM test_plan_registry ORDER BY created_at DESC LIMIT 1`
    );

    if (registry.rows.length === 0) {
      return res.status(404).json({ error: 'No test plan found' });
    }

    const latestPlan = registry.rows[0].test_plan_name;
    console.log(latestPlan);
    const table = latestPlan.toLowerCase().replace(/[^a-z0-9_]/g, '_');

    const statusDist = await pool.query(
      `SELECT status, COUNT(*) FROM ${table} GROUP BY status`
    );
    const resultDist = await pool.query(
      `SELECT test_result, COUNT(*) FROM ${table} GROUP BY test_result`
    );

    res.json({
      testPlanName: latestPlan,
      statusData: statusDist.rows,
      resultData: resultDist.rows
    });
  } catch (err) {
    console.error('Error fetching pie chart data:', err);
    res.status(500).json({ error: 'Failed to load pie chart data' });
  }
});



// Add a new column to master_table
app.post('/api/add-column', async (req, res) => {
  const { columnName, columnType } = req.body;
  if (!columnName || !columnType) {
    return res.status(400).json({ message: 'Column name and type are required' });
  }

  const validTypes = ['TEXT', 'INTEGER', 'BOOLEAN', 'DATE', 'TIMESTAMP'];
  if (!validTypes.includes(columnType.toUpperCase())) {
    return res.status(400).json({ message: 'Invalid column type' });
  }

  try {
    await pool.query(`ALTER TABLE master_table ADD COLUMN "${columnName}" ${columnType.toUpperCase()}`);
    res.json({ message: 'Column added successfully' });
  } catch (err) {
    console.error('Error adding column:', err);
    res.status(500).json({ error: err.message });
  }
});


// Delete a column from master_table
app.post('/api/delete-column', async (req, res) => {
  const { columnName } = req.body;
  if (!columnName) return res.status(400).json({ message: 'Column name is required' });

  try {
    await pool.query(`ALTER TABLE master_table DROP COLUMN "${columnName}"`);
    res.json({ message: 'Column deleted successfully' });
  } catch (err) {
    console.error('Error deleting column:', err);
    res.status(500).json({ error: err.message });
  }
});


// Start server
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));