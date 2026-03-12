import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, KeyboardAvoidingView, Platform, Dimensions, Image } from 'react-native';
import * as Linking from 'expo-linking';
import { insforge } from '../services/insforge';
import { Colors, BorderRadius, Spacing, Shadows } from '../theme';
import { useAuth } from '../context/AuthContext';

const { width } = Dimensions.get('window');

export default function SignupScreen({ navigation }: any) {
  const { refreshSession } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignup = async () => {
    if (!email || !password || !name || !username) {
      setError('Please fill all fields.');
      return;
    }
    if (username.length < 3) {
      setError('Username must be at least 3 characters.');
      return;
    }
    setLoading(true);
    setError(null);
    const { data, error } = await insforge.auth.signUp({
      email,
      password,
      name,
    });
    if (error) {
      setError(error.message);
    } else {
      // Save username to profile
      if (data?.user?.id) {
        await insforge.auth.setProfile({ username });
      }
      await refreshSession();
      navigation.navigate('Login');
    }
    setLoading(false);
  };

  const handleGoogleSignup = async () => {
    try {
      setLoading(true);
      setError(null);
      const { error } = await insforge.auth.signInWithOAuth({
        provider: 'google',
        redirectTo: Linking.createURL('/'),
      });
      if (error) throw error;
    } catch (e: any) {
      setError(e.message || 'Failed to initialize Google signup');
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView 
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.formContainer}>
        <View style={styles.header}>
          <Image 
            source={require('../../assets/icon.png')} 
            style={styles.logo} 
            resizeMode="contain" 
          />
          <Text style={styles.title}>Create your account</Text>
          <Text style={styles.subtitle}>Welcome to ElectroGo</Text>
        </View>

        {error && (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* OAuth Provider Button */}
        <TouchableOpacity 
          style={styles.oauthButton} 
          onPress={handleGoogleSignup}
          disabled={loading}
        >
          <Text style={styles.oauthIcon}>G</Text>
          <Text style={styles.oauthButtonText}>Continue with Google</Text>
        </TouchableOpacity>

        <View style={styles.dividerContainer}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>or</Text>
          <View style={styles.dividerLine} />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Full name</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="John Doe"
            placeholderTextColor={Colors.slate500}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Username</Text>
          <TextInput
            style={styles.input}
            value={username}
            onChangeText={(text) => setUsername(text.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
            placeholder="eco_rider"
            autoCapitalize="none"
            placeholderTextColor={Colors.slate500}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Email address</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholderTextColor={Colors.slate500}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Password</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholderTextColor={Colors.slate500}
          />
        </View>

        <TouchableOpacity 
          style={styles.signupButton} 
          onPress={handleSignup}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={Colors.white} />
          ) : (
            <Text style={styles.signupButtonText}>Continue</Text>
          )}
        </TouchableOpacity>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Already have an account? </Text>
          <TouchableOpacity onPress={() => navigation.navigate('Login')}>
            <Text style={styles.loginLink}>Sign in</Text>
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#090A0C', // Titanium Dark
    justifyContent: 'center',
    alignItems: 'center',
  },
  formContainer: {
    width: width * 0.9,
    maxWidth: 400,
    backgroundColor: '#121418', // Card background
    padding: Spacing.xl,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#272B36',
    ...Shadows.md,
  },
  logo: {
    width: 80,
    height: 80,
    marginBottom: Spacing.md,
  },
  header: {
    marginBottom: Spacing.xl,
    alignItems: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.white,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.slate400,
  },
  errorContainer: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    padding: Spacing.md,
    borderRadius: 8,
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.2)',
  },
  errorText: {
    color: Colors.red500,
    fontSize: 13,
    textAlign: 'center',
    fontWeight: '500',
  },
  oauthButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1A1D24', // Lighter surface
    borderWidth: 1,
    borderColor: '#272B36',
    padding: 14,
    borderRadius: 8,
    marginBottom: Spacing.lg,
  },
  oauthIcon: {
    color: Colors.white,
    fontSize: 18,
    fontWeight: '900',
    marginRight: 12,
  },
  oauthButtonText: {
    color: Colors.white,
    fontSize: 15,
    fontWeight: '600',
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#272B36',
  },
  dividerText: {
    color: Colors.slate500,
    fontSize: 13,
    paddingHorizontal: 16,
    textTransform: 'uppercase',
    fontWeight: '600',
    letterSpacing: 1,
  },
  inputGroup: {
    marginBottom: Spacing.lg,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.slate400,
    marginBottom: Spacing.sm,
  },
  input: {
    borderWidth: 1,
    borderColor: '#272B36',
    padding: 14,
    borderRadius: 8,
    fontSize: 15,
    color: Colors.white,
    backgroundColor: '#090A0C', // Deep black input
  },
  signupButton: {
    backgroundColor: Colors.white,
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: Spacing.xs,
  },
  signupButtonText: {
    color: '#090A0C',
    fontWeight: '700',
    fontSize: 15,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: Spacing.xl,
  },
  footerText: {
    color: Colors.slate500,
    fontSize: 14,
  },
  loginLink: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '600',
  },
});
