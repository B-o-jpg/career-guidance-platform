import React, { createContext, useState, useEffect, useContext } from 'react';
import { 
  signInWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  sendEmailVerification
} from 'firebase/auth';
import { auth } from '../firebase';
import axios from 'axios';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const idToken = await user.getIdToken();
          const response = await axios.post(
            `${process.env.REACT_APP_API_URL}/auth/login`,
            { email: user.email, idToken },
            { headers: { Authorization: `Bearer ${idToken}` } }
          );
          setCurrentUser({ ...user, ...response.data.user, idToken });
        } catch (error) {
          console.error('Error fetching user data:', error);
          setCurrentUser(null);
        }
      } else {
        setCurrentUser(null);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const login = async (email, password) => {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const idToken = await userCredential.user.getIdToken();
    
    const response = await axios.post(
      `${process.env.REACT_APP_API_URL}/auth/login`,
      { email, idToken }
    );

    if (response.data.user) {
      setCurrentUser({ ...userCredential.user, ...response.data.user, idToken });
    }

    return response.data;
  };

  const logout = () => signOut(auth);

  const register = async (data) => {
    return await axios.post(`${process.env.REACT_APP_API_URL}/auth/register`, data);
  };

  const value = {
    currentUser,
    login,
    logout,
    register,
    loading
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};