// backend/src/routes/student.js
const express = require('express');
const router = express.Router();
const { verifyToken, checkRole } = require('../middleware/auth');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');

// Apply authentication middleware to all routes
router.use(verifyToken);
router.use(checkRole('student'));

// Multer configuration for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only PDF, JPEG, and PNG allowed.'));
    }
  }
});

// Get all institutions and their courses
router.get('/institutions', async (req, res) => {
  try {
    const institutionsSnapshot = await db.collection('institutions')
      .where('status', '==', 'approved')
      .get();

    const institutions = [];
    for (const doc of institutionsSnapshot.docs) {
      const institutionData = { id: doc.id, ...doc.data() };
      
      // Get courses for this institution
      const coursesSnapshot = await db.collection('courses')
        .where('institutionId', '==', doc.id)
        .get();
      
      institutionData.courses = coursesSnapshot.docs.map(courseDoc => ({
        id: courseDoc.id,
        ...courseDoc.data()
      }));
      
      institutions.push(institutionData);
    }

    res.json({ institutions });
  } catch (error) {
    console.error('Error fetching institutions:', error);
    res.status(500).json({ error: 'Failed to fetch institutions' });
  }
});

// Get student's profile
router.get('/profile', async (req, res) => {
  try {
    const studentDoc = await db.collection('users').doc(req.user.uid).get();
    
    if (!studentDoc.exists) {
      return res.status(404).json({ error: 'Student not found' });
    }

    res.json({ profile: studentDoc.data() });
  } catch (error) {
    console.error('Error fetching profile:', error);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

// Update student profile
router.put('/profile', async (req, res) => {
  try {
    const { fullName, phone, address, qualifications, ...otherData } = req.body;

    await db.collection('users').doc(req.user.uid).update({
      fullName,
      phone,
      address,
      qualifications,
      profile: otherData,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.json({ message: 'Profile updated successfully' });
  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// Apply for courses (max 2 per institution)
router.post('/apply', async (req, res) => {
  try {
    const { courseId, institutionId, documents } = req.body;

    // Check if course exists
    const courseDoc = await db.collection('courses').doc(courseId).get();
    if (!courseDoc.exists) {
      return res.status(404).json({ error: 'Course not found' });
    }

    const courseData = courseDoc.data();

    // Check student qualifications against course requirements
    const studentDoc = await db.collection('users').doc(req.user.uid).get();
    const studentData = studentDoc.data();
    
    if (!meetsRequirements(studentData.qualifications, courseData.requirements)) {
      return res.status(400).json({ 
        error: 'You do not meet the minimum requirements for this course' 
      });
    }

    // Check how many applications student has for this institution
    const existingAppsSnapshot = await db.collection('applications')
      .where('studentId', '==', req.user.uid)
      .where('institutionId', '==', institutionId)
      .where('status', 'in', ['pending', 'admitted'])
      .get();

    if (existingAppsSnapshot.size >= 2) {
      return res.status(400).json({ 
        error: 'You can only apply for a maximum of 2 courses per institution' 
      });
    }

    // Check if already applied for this course
    const duplicateApp = existingAppsSnapshot.docs.find(
      doc => doc.data().courseId === courseId
    );
    
    if (duplicateApp) {
      return res.status(400).json({ 
        error: 'You have already applied for this course' 
      });
    }

    // Create application
    const priority = existingAppsSnapshot.size + 1;
    
    await db.collection('applications').add({
      studentId: req.user.uid,
      courseId,
      institutionId,
      studentName: studentData.fullName,
      studentEmail: studentData.email,
      courseName: courseData.name,
      status: 'pending',
      priority,
      documents: documents || [],
      appliedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.status(201).json({ 
      message: 'Application submitted successfully',
      priority 
    });

  } catch (error) {
    console.error('Error applying for course:', error);
    res.status(500).json({ error: 'Failed to submit application' });
  }
});

// Helper function to check requirements
function meetsRequirements(studentQuals, courseReqs) {
  if (!courseReqs || !studentQuals) return true;
  
  // Check minimum grade/points
  if (courseReqs.minimumGrade && studentQuals.grade) {
    if (studentQuals.grade < courseReqs.minimumGrade) {
      return false;
    }
  }
  
  // Check required subjects
  if (courseReqs.requiredSubjects && courseReqs.requiredSubjects.length > 0) {
    const studentSubjects = studentQuals.subjects || [];
    const hasAllSubjects = courseReqs.requiredSubjects.every(
      reqSub => studentSubjects.includes(reqSub)
    );
    if (!hasAllSubjects) return false;
  }
  
  return true;
}

// Get student's applications
router.get('/applications', async (req, res) => {
  try {
    const applicationsSnapshot = await db.collection('applications')
      .where('studentId', '==', req.user.uid)
      .orderBy('appliedAt', 'desc')
      .get();

    const applications = applicationsSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    res.json({ applications });
  } catch (error) {
    console.error('Error fetching applications:', error);
    res.status(500).json({ error: 'Failed to fetch applications' });
  }
});

// Select admission (when admitted to multiple institutions)
router.post('/select-admission/:applicationId', async (req, res) => {
  try {
    const { applicationId } = req.params;

    // Get the selected application
    const appDoc = await db.collection('applications').doc(applicationId).get();
    
    if (!appDoc.exists) {
      return res.status(404).json({ error: 'Application not found' });
    }

    const appData = appDoc.data();

    if (appData.studentId !== req.user.uid) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    if (appData.status !== 'admitted') {
      return res.status(400).json({ error: 'Application not in admitted status' });
    }

    const batch = db.batch();

    // Mark selected application as accepted
    batch.update(db.collection('applications').doc(applicationId), {
      status: 'accepted',
      acceptedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    // Get all other admitted applications for this student
    const otherAppsSnapshot = await db.collection('applications')
      .where('studentId', '==', req.user.uid)
      .where('status', '==', 'admitted')
      .get();

    // Reject other admitted applications
    for (const doc of otherAppsSnapshot.docs) {
      if (doc.id !== applicationId) {
        batch.update(db.collection('applications').doc(doc.id), {
          status: 'rejected_by_student',
          rejectedAt: admin.firestore.FieldValue.serverTimestamp()
        });

        // Promote waiting list students
        const courseId = doc.data().courseId;
        const institutionId = doc.data().institutionId;
        
        // Find first waiting student for this course
        const waitingSnapshot = await db.collection('applications')
          .where('courseId', '==', courseId)
          .where('institutionId', '==', institutionId)
          .where('status', '==', 'waiting')
          .orderBy('appliedAt', 'asc')
          .limit(1)
          .get();

        if (!waitingSnapshot.empty) {
          const waitingDoc = waitingSnapshot.docs[0];
          batch.update(db.collection('applications').doc(waitingDoc.id), {
            status: 'admitted',
            admittedAt: admin.firestore.FieldValue.serverTimestamp(),
            promotedFromWaitingList: true
          });
        }
      }
    }

    await batch.commit();

    res.json({ message: 'Admission selected successfully' });

  } catch (error) {
    console.error('Error selecting admission:', error);
    res.status(500).json({ error: 'Failed to select admission' });
  }
});

// Upload transcript
router.post('/transcript', upload.single('transcript'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { institutionId, gpa, graduationDate } = req.body;

    // Upload to Firebase Storage
    const fileName = `transcripts/${req.user.uid}/${uuidv4()}_${req.file.originalname}`;
    const file = storage.bucket().file(fileName);

    await file.save(req.file.buffer, {
      metadata: {
        contentType: req.file.mimetype
      }
    });

    // Make file publicly accessible
    await file.makePublic();
    const fileUrl = `https://storage.googleapis.com/${storage.bucket().name}/${fileName}`;

    // Save transcript record
    await db.collection('transcripts').add({
      studentId: req.user.uid,
      institutionId,
      gpa: parseFloat(gpa),
      graduationDate,
      fileUrl,
      fileName: req.file.originalname,
      uploadedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    // Update student profile
    await db.collection('users').doc(req.user.uid).update({
      hasTranscript: true,
      gpa: parseFloat(gpa),
      graduationDate
    });

    res.json({ 
      message: 'Transcript uploaded successfully',
      fileUrl 
    });

  } catch (error) {
    console.error('Error uploading transcript:', error);
    res.status(500).json({ error: 'Failed to upload transcript' });
  }
});

// Get available jobs (filtered by qualifications)
router.get('/jobs', async (req, res) => {
  try {
    // Get student profile
    const studentDoc = await db.collection('users').doc(req.user.uid).get();
    const studentData = studentDoc.data();

    if (!studentData.hasTranscript) {
      return res.json({ 
        jobs: [],
        message: 'Please upload your transcript to view job opportunities' 
      });
    }

    // Get all active jobs
    const jobsSnapshot = await db.collection('jobs')
      .where('status', '==', 'active')
      .get();

    const matchedJobs = [];

    for (const jobDoc of jobsSnapshot.docs) {
      const jobData = jobDoc.data();
      
      // Calculate match score
      const matchScore = calculateJobMatch(studentData, jobData);
      
      // Only show jobs with at least 50% match
      if (matchScore >= 50) {
        matchedJobs.push({
          id: jobDoc.id,
          ...jobData,
          matchScore
        });
      }
    }

    // Sort by match score
    matchedJobs.sort((a, b) => b.matchScore - a.matchScore);

    res.json({ jobs: matchedJobs });

  } catch (error) {
    console.error('Error fetching jobs:', error);
    res.status(500).json({ error: 'Failed to fetch jobs' });
  }
});

// Calculate job match score
function calculateJobMatch(student, job) {
  let score = 0;
  let maxScore = 0;

  // GPA match (30 points)
  maxScore += 30;
  if (job.requirements?.minimumGPA) {
    if (student.gpa >= job.requirements.minimumGPA) {
      score += 30;
    } else {
      score += Math.max(0, (student.gpa / job.requirements.minimumGPA) * 30);
    }
  } else {
    score += 30;
  }

  // Field of study (40 points)
  maxScore += 40;
  if (job.requirements?.fieldOfStudy && student.qualifications?.fieldOfStudy) {
    if (job.requirements.fieldOfStudy.toLowerCase() === 
        student.qualifications.fieldOfStudy.toLowerCase()) {
      score += 40;
    }
  }

  // Work experience (20 points)
  maxScore += 20;
  const studentExp = student.workExperience?.length || 0;
  const requiredExp = job.requirements?.yearsOfExperience || 0;
  if (studentExp >= requiredExp) {
    score += 20;
  } else if (requiredExp > 0) {
    score += (studentExp / requiredExp) * 20;
  }

  // Certificates (10 points)
  maxScore += 10;
  if (job.requirements?.certificates && student.certificates) {
    const matchingCerts = student.certificates.filter(cert =>
      job.requirements.certificates.includes(cert)
    );
    score += (matchingCerts.length / job.requirements.certificates.length) * 10;
  } else {
    score += 10;
  }

  return Math.round((score / maxScore) * 100);
}

// Apply for job
router.post('/jobs/:jobId/apply', async (req, res) => {
  try {
    const { jobId } = req.params;
    const { coverLetter } = req.body;

    // Check if job exists
    const jobDoc = await db.collection('jobs').doc(jobId).get();
    if (!jobDoc.exists) {
      return res.status(404).json({ error: 'Job not found' });
    }

    // Check if already applied
    const existingAppSnapshot = await db.collection('jobApplications')
      .where('studentId', '==', req.user.uid)
      .where('jobId', '==', jobId)
      .get();

    if (!existingAppSnapshot.empty) {
      return res.status(400).json({ error: 'Already applied for this job' });
    }

    // Get student data for match score
    const studentDoc = await db.collection('users').doc(req.user.uid).get();
    const studentData = studentDoc.data();
    const jobData = jobDoc.data();

    const matchScore = calculateJobMatch(studentData, jobData);

    // Create application
    await db.collection('jobApplications').add({
      studentId: req.user.uid,
      jobId,
      companyId: jobData.companyId,
      studentName: studentData.fullName,
      studentEmail: studentData.email,
      coverLetter,
      matchScore,
      status: 'pending',
      appliedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.status(201).json({ message: 'Application submitted successfully' });

  } catch (error) {
    console.error('Error applying for job:', error);
    res.status(500).json({ error: 'Failed to submit application' });
  }
});

// Get student's job applications
router.get('/job-applications', async (req, res) => {
  try {
    const applicationsSnapshot = await db.collection('jobApplications')
      .where('studentId', '==', req.user.uid)
      .orderBy('appliedAt', 'desc')
      .get();

    const applications = [];
    for (const doc of applicationsSnapshot.docs) {
      const appData = doc.data();
      
      // Get job details
      const jobDoc = await db.collection('jobs').doc(appData.jobId).get();
      
      applications.push({
        id: doc.id,
        ...appData,
        jobDetails: jobDoc.exists ? jobDoc.data() : null
      });
    }

    res.json({ applications });
  } catch (error) {
    console.error('Error fetching job applications:', error);
    res.status(500).json({ error: 'Failed to fetch job applications' });
  }
});

module.exports = router;