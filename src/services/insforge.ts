import '@insforge/sdk'; // polyfill
import { createClient } from '@insforge/sdk';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const insforge = createClient({
  baseUrl: 'https://pb7peynf.us-east.insforge.app',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzMyMTE3ODh9.9yW-xyF2qgS4bXcdxJYZ-S0mHKl2_ngwiyyR-LLillc',
});
