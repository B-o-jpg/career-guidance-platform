// backend/src/routes/institute.js
const express = require('express');
const router = express.Router();
const { verifyToken, checkRole } = require('../middleware/auth');

router.use(verifyToken);
router.use(checkRole('institute'));

// Get institution profile
router.get('/profile', async (req, res) => {
  try {
    const institutionDoc = await db.collection('institutions')
      .doc(req.user.uid)
      .get();

    if (!institutionDoc.exists) {
      return res.status(404).json({ error: 'Institution not found' });
    }

    res.json({ institution: institutionDoc.data() });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

// Update institution profile
router.put('/profile', async (req, res) => {
  try {
    const updates = req.body;
    delete updates.status; // Prevent status manipulation

    await db.collection('institutions').doc(req.user.uid).update({
      ...updates,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.json({ message: 'Profile updated successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// Add faculty
router.post('/faculties', async (req, res) => {
  try {
    const { name, description } = req.body;

    const facultyRef = await db.collection('faculties').add({
      institutionId: req.user.uid,
      name,
      description,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.status(201).json({ 
      message: 'Faculty added successfully',
      facultyId: facultyRef.id 
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to add faculty' });
  }
});

// Get faculties
router.get('/faculties', async (req, res) => {
  try {
    const facultiesSnapshot = await db.collection('faculties')
      .where('institutionId', '==', req.user.uid)
      .get();

    const faculties = facultiesSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    res.json({ faculties });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch faculties' });
  }
});

// Add course
router.post('/courses', async (req, res) => {
  try {
    const { facultyId, name, description, requirements, capacity, duration } = req.body;

    await db.collection('courses').add({
      institutionId: req.user.uid,
      facultyId,
      name,
      description,
      requirements: requirements || {},
      capacity: capacity || 50,
      duration,
      enrolledCount: 0,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.status(201).json({ message: 'Course added successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to add course' });
  }
});

// Get courses
router.get('/courses', async (req, res) => {
  try {
    const coursesSnapshot = await db.collection('courses')
      .where('institutionId', '==', req.user.uid)
      .get();

    const courses = coursesSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    res.json({ courses });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch courses' });
  }
});

// Get applications
router.get('/applications', async (req, res) => {
  try {
    const { status } = req.query;
    let query = db.collection('applications')
      .where('institutionId', '==', req.user.uid);

    if (status) {
      query = query.where('status', '==', status);
    }

    const applicationsSnapshot = await query
      .orderBy('appliedAt', 'desc')
      .get();

    const applications = applicationsSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    res.json({ applications });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch applications' });
  }
});

// Update application status (admit, reject, waiting)
router.put('/applications/:applicationId', async (req, res) => {
  try {
    const { applicationId } = req.params;
    const { status, reason } = req.body;

    if (!['admitted', 'rejected', 'waiting'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const appDoc = await db.collection('applications').doc(applicationId).get();
    if (!appDoc.exists) {
      return res.status(404).json({ error: 'Application not found' });
    }

    const appData = appDoc.data();
    if (appData.institutionId !== req.user.uid) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    // Check if course has capacity
    if (status === 'admitted') {
      const courseDoc = await db.collection('courses').doc(appData.courseId).get();
      const courseData = courseDoc.data();

      const admittedCount = await db.collection('applications')
        .where('courseId', '==', appData.courseId)
        .where('status', '==', 'admitted')
        .get();

      if (admittedCount.size >= courseData.capacity) {
        return res.status(400).json({ 
          error: 'Course capacity reached. Consider placing on waiting list.' 
        });
      }

      // Check if student is already admitted to another course in same institution
      const otherAdmissionsSnapshot = await db.collection('applications')
        .where('studentId', '==', appData.studentId)
        .where('institutionId', '==', req.user.uid)
        .where('status', '==', 'admitted')
        .get();

      if (!otherAdmissionsSnapshot.empty) {
        return res.status(400).json({ 
          error: 'Student already admitted to another course in your institution' 
        });
      }
    }

    await db.collection('applications').doc(applicationId).update({
      status,
      reason: reason || null,
      processedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.json({ message: `Application ${status} successfully` });

  } catch (error) {
    console.error('Error updating application:', error);
    res.status(500).json({ error: 'Failed to update application' });
  }
});

// Publish admissions
router.post('/publish-admissions', async (req, res) => {
  try {
    const { courseId, admissionMessage } = req.body;

    const applicationsSnapshot = await db.collection('applications')
      .where('institutionId', '==', req.user.uid)
      .where('courseId', '==', courseId)
      .where('status', 'in', ['admitted', 'rejected'])
      .get();

    const batch = db.batch();

    applicationsSnapshot.docs.forEach(doc => {
      batch.update(doc.ref, {
        published: true,
        publishedAt: admin.firestore.FieldValue.serverTimestamp(),
        admissionMessage
      });
    });

    await batch.commit();

    res.json({ 
      message: 'Admissions published successfully',
      count: applicationsSnapshot.size 
    });

  } catch (error) {
    res.status(500).json({ error: 'Failed to publish admissions' });
  }
});

module.exports = router;
