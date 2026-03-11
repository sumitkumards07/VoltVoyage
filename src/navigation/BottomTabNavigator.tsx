import React from 'react';
import { View, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Shadows } from '../theme';
import HomeScreen from '../screens/HomeScreen';
import ChargingScreen from '../screens/ChargingScreen';
import TripScreen from '../screens/TripScreen';
import CommunityScreen from '../screens/CommunityScreen';
import AccountScreen from '../screens/AccountScreen';

const Tab = createBottomTabNavigator();

function TripTabButton({ onPress }: { onPress?: () => void }) {
  return (
    <TouchableOpacity
      style={styles.tripButtonWrapper}
      onPress={onPress}
      activeOpacity={0.85}
    >
      <View style={styles.tripButton}>
        <MaterialIcons name="route" size={28} color={Colors.white} />
      </View>
    </TouchableOpacity>
  );
}

export default function BottomTabNavigator() {
  return (
    <Tab.Navigator
      id="main-tabs"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.slate400,
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.tabBarLabel,
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          tabBarIcon: ({ color, focused }) => (
            <MaterialIcons
              name="home"
              size={26}
              color={color}
            />
          ),
        }}
      />
      <Tab.Screen
        name="Charging"
        component={ChargingScreen}
        options={{
          tabBarIcon: ({ color }) => (
            <MaterialIcons name="ev-station" size={26} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Trip"
        component={TripScreen}
        options={{
          tabBarButton: (props) => (
            <TripTabButton onPress={props.onPress as () => void} />
          ),
          tabBarLabel: () => null,
        }}
      />
      <Tab.Screen
        name="Community"
        component={CommunityScreen}
        options={{
          tabBarIcon: ({ color }) => (
            <MaterialIcons name="groups" size={26} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Account"
        component={AccountScreen}
        options={{
          tabBarIcon: ({ color }) => (
            <MaterialIcons name="person" size={26} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    position: 'absolute',
    backgroundColor: Colors.backgroundGrouped,
    borderTopWidth: 1,
    borderTopColor: 'rgba(244,140,37,0.05)',
    height: Platform.OS === 'ios' ? 88 : 70,
    paddingBottom: Platform.OS === 'ios' ? 24 : 8,
    paddingTop: 8,
    ...Shadows.sm,
  },
  tabBarLabel: {
    fontSize: 10,
    fontWeight: '700',
  },
  tripButtonWrapper: {
    top: -24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tripButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: Colors.backgroundGrouped,
    ...Shadows.primaryGlow,
  },
});
