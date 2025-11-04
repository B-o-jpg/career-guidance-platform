const express2 = require('express');
const router2 = express2.Router();
const { verifyToken: vt, checkRole: cr } = require('../middleware/auth');

router2.use(vt);
router2.use(cr('company'));

// Get company profile
router2.get('/profile', async (req, res) => {
  try {
    const companyDoc = await db.collection('companies').doc(req.user.uid).get();

    if (!companyDoc.exists) {
      return res.status(404).json({ error: 'Company not found' });
    }

    res.json({ company: companyDoc.data() });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

// Update company profile
router2.put('/profile', async (req, res) => {
  try {
    const updates = req.body;
    delete updates.status;

    await db.collection('companies').doc(req.user.uid).update({
      ...updates,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.json({ message: 'Profile updated successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// Post job
router2.post('/jobs', async (req, res) => {
  try {
    const { 
      title, description, requirements, location, 
      salary, jobType, deadline 
    } = req.body;

    const companyDoc = await db.collection('companies').doc(req.user.uid).get();
    const companyData = companyDoc.data();

    await db.collection('jobs').add({
      companyId: req.user.uid,
      companyName: companyData.name,
      title,
      description,
      requirements: requirements || {},
      location,
      salary,
      jobType,
      deadline,
      status: 'active',
      postedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.status(201).json({ message: 'Job posted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to post job' });
  }
});

// Get company's jobs
router2.get('/jobs', async (req, res) => {
  try {
    const jobsSnapshot = await db.collection('jobs')
      .where('companyId', '==', req.user.uid)
      .orderBy('postedAt', 'desc')
      .get();

    const jobs = jobsSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    res.json({ jobs });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch jobs' });
  }
});

// Update job
router2.put('/jobs/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;
    const updates = req.body;

    const jobDoc = await db.collection('jobs').doc(jobId).get();
    if (!jobDoc.exists || jobDoc.data().companyId !== req.user.uid) {
      return res.status(404).json({ error: 'Job not found' });
    }

    await db.collection('jobs').doc(jobId).update({
      ...updates,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.json({ message: 'Job updated successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update job' });
  }
});

// Delete job
router2.delete('/jobs/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;

    const jobDoc = await db.collection('jobs').doc(jobId).get();
    if (!jobDoc.exists || jobDoc.data().companyId !== req.user.uid) {
      return res.status(404).json({ error: 'Job not found' });
    }

    await db.collection('jobs').doc(jobId).delete();

    res.json({ message: 'Job deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete job' });
  }
});

// Get qualified applicants for a job
router2.get('/jobs/:jobId/applicants', async (req, res) => {
  try {
    const { jobId } = req.params;
    const { minMatchScore = 50 } = req.query;

    // Verify job belongs to company
    const jobDoc = await db.collection('jobs').doc(jobId).get();
    if (!jobDoc.exists || jobDoc.data().companyId !== req.user.uid) {
      return res.status(404).json({ error: 'Job not found' });
    }

    // Get applications with match score above threshold
    const applicationsSnapshot = await db.collection('jobApplications')
      .where('jobId', '==', jobId)
      .where('matchScore', '>=', parseInt(minMatchScore))
      .orderBy('matchScore', 'desc')
      .get();

    const applicants = [];
    for (const doc of applicationsSnapshot.docs) {
      const appData = doc.data();
      
      // Get student profile
      const studentDoc = await db.collection('users').doc(appData.studentId).get();
      
      applicants.push({
        id: doc.id,
        ...appData,
        studentProfile: studentDoc.exists ? studentDoc.data() : null
      });
    }

    res.json({ applicants });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch applicants' });
  }
});

// Update application status
router2.put('/applications/:applicationId', async (req, res) => {
  try {
    const { applicationId } = req.params;
    const { status, feedback } = req.body;

    const appDoc = await db.collection('jobApplications').doc(applicationId).get();
    if (!appDoc.exists || appDoc.data().companyId !== req.user.uid) {
      return res.status(404).json({ error: 'Application not found' });
    }

    await db.collection('jobApplications').doc(applicationId).update({
      status,
      feedback: feedback || null,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.json({ message: 'Application updated successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update application' });
  }
});

module.exports = router2;