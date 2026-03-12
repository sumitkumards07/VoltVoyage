import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Switch,
  Platform,
} from 'react-native';
import * as Linking from 'expo-linking';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Shadows, BorderRadius, Spacing } from '../theme';
import { useAuth } from '../context/AuthContext';
import { insforge } from '../services/insforge';
import { usePreferenceStore } from '../store/preferenceStore';

export default function AccountScreen() {
  const { user, profile: authProfile, refreshSession } = useAuth();

  const [profileData, setProfileData] = useState<any>(null);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);

  // Modal states
  const [activeModal, setActiveModal] = useState<string | null>(null);

  // Toggle states for settings
  const [pushEnabled, setPushEnabled] = useState(true);
  const [smsEnabled, setSmsEnabled] = useState(false);
  const [biometrics, setBiometrics] = useState(true);
  const [shareDataEnabled, setShareDataEnabled] = useState(true);

  // Preference Store integration
  const {
    prioritizeHighSpeed,
    setPrioritizeHighSpeed,
    avoidBusyHubs,
    setAvoidBusyHubs,
    stationSocBoundary,
    setStationSocBoundary,
    destinationSocBoundary,
    setDestinationSocBoundary,
    preferredNetworks,
    togglePreferredNetwork,
    selectedPlugs,
    togglePlug
  } = usePreferenceStore();

  useEffect(() => {
    if (user) {
      fetchUserData();
    }
  }, [user]);

  const fetchUserData = async () => {
    try {
      setLoading(true);
      
      const { data: profile } = await insforge.database
        .from('profiles')
        .select('*')
        .eq('id', user!.id)
        .single();
        
      if (profile) setProfileData(profile);

      const { data: vData } = await insforge.database
        .from('vehicles')
        .select('*')
        .eq('user_id', user!.id);
        
      if (vData && vData.length > 0) {
        setVehicles(vData);
      } else {
        setVehicles([
          {
            id: 'mock1',
            make: 'Tata',
            model: profile?.car_model || 'Nexon EV Max',
            battery_capacity_kwh: 40.5,
            max_range_km: 312,
            plug_type: 'CCS2',
            color: 'Intensi-Teal',
            vin: 'MAT1234567890XYZ',
            odometer: '12,450 km',
            last_charged: 'Today, 08:30 AM',
            current_soc: 72
          }
        ]);
      }
    } catch (e) {
      console.warn('Error fetching account backend data:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await insforge.auth.signOut();
    await refreshSession();
  };

  const handleAddVehicle = async () => {
    if (!user) return;
    try {
      setIsAdding(true);
      
      const newVehicle = {
        user_id: user.id,
        make: 'Tesla',
        model: 'Model Y Long Range',
        battery_capacity_kwh: 75,
        max_range_km: 531,
        plug_type: 'CCS2',
        color: 'Deep Blue Metallic',
        vin: 'LRW3E7FS1MC' + Math.floor(Math.random() * 999999), 
        odometer: '1,200 km',
        current_soc: 80,
      };

      const { data, error } = await insforge.database
        .from('vehicles')
        .insert([newVehicle])
        .select();

      if (error) throw error;
      
      // Refresh the locally displayed list
      await fetchUserData();
    } catch (e) {
      console.warn('Error adding vehicle', e);
    } finally {
      setIsAdding(false);
    }
  };

  const handleConnectGoogle = async () => {
    try {
      const { error } = await insforge.auth.signInWithOAuth({
        provider: 'google',
        redirectTo: Linking.createURL('/'),
      });
      if (error) throw error;
    } catch (e) {
      console.warn('Error connecting Google account', e);
    }
  };

  const togglePlugHandler = (plugName: string) => {
    togglePlug(plugName);
  };

  const toggleNetworkHandler = (networkName: string) => {
    togglePreferredNetwork(networkName);
  };

  const displayName = authProfile?.username || profileData?.username || profileData?.full_name || user?.user_metadata?.name || 'ElectroGo User';
  const displayEmail = user?.email || 'user@electrogo.in';
  const displayUsername = authProfile?.username || profileData?.username;
  
  const stats = [
    { label: 'Trips', value: profileData?.total_trips || '128' },
    { label: 'Reviews', value: profileData?.total_reviews || '42' },
    { label: 'Saved', value: `${profileData?.total_kwh_saved || '598'} kWh` },
  ];

  const isGoogleConnected = user?.providers?.includes('google');

  const PREFERENCES = [
    { id: 'personal', icon: 'person' as const, label: 'Personal Information' },
    { id: 'wallet', icon: 'account-balance-wallet' as const, label: 'Wallet & Payments' },
    { id: 'charging', icon: 'ev-station' as const, label: 'Charging Preferences' },
    { id: 'plugs', icon: 'power' as const, label: 'Plug Types & Adapters' },
    { id: 'notifications', icon: 'notifications' as const, label: 'Notifications' },
    { id: 'security', icon: 'security' as const, label: 'Privacy & Security' },
  ];

  const renderModalContent = () => {
    switch (activeModal) {
      case 'personal':
        return (
          <View style={styles.modalBody}>
            <Text style={styles.modalHeading}>Personal Information</Text>
            
            <View style={styles.infoBlock}>
              <Text style={styles.infoLabel}>Full Name</Text>
              <Text style={styles.infoValue}>{displayName}</Text>
            </View>
            <View style={styles.infoBlock}>
              <Text style={styles.infoLabel}>Email Address</Text>
              <View style={styles.verifiedRow}>
                <Text style={styles.infoValue}>{displayEmail}</Text>
                <View style={styles.verifiedBadge}>
                  <MaterialIcons name="verified" size={12} color={Colors.white} />
                  <Text style={styles.verifiedText}>Verified</Text>
                </View>
              </View>
            </View>
            <View style={styles.infoBlock}>
              <Text style={styles.infoLabel}>Phone Number</Text>
              <Text style={styles.infoValue}>+91 98765 43210</Text>
            </View>
            <View style={styles.infoBlock}>
              <Text style={styles.infoLabel}>Account Level & XP</Text>
              <Text style={styles.infoValue}>Level {profileData?.current_level || 14} • 8,450 XP</Text>
            </View>
            <View style={styles.infoBlock}>
              <Text style={styles.infoLabel}>Member Since</Text>
              <Text style={styles.infoValue}>August 2024</Text>
            </View>
            <View style={styles.infoBlock}>
              <Text style={styles.infoLabel}>Lifetime CO₂ Offset</Text>
              <Text style={[styles.infoValue, { color: Colors.green500, fontWeight: '800' }]}>
                {profileData?.co2_offset_kg || '1,245'} kg saved
              </Text>
            </View>
          </View>
        );

      case 'wallet':
        return (
          <ScrollView showsVerticalScrollIndicator={false} style={styles.modalBody}>
            <Text style={styles.modalHeading}>Wallet & Payments</Text>
            
            <View style={styles.walletCard}>
              <View style={styles.walletHeader}>
                <Text style={styles.walletLabel}>ElectroGo Balance</Text>
                <MaterialIcons name="account-balance-wallet" size={20} color="#A5B4FC" />
              </View>
              <Text style={styles.walletBalance}>₹{profileData?.wallet_balance || '2,500.00'}</Text>
              <Text style={styles.walletAutoReload}>Auto-reload is ON (min. ₹500)</Text>
              <TouchableOpacity 
                style={styles.addMoneyBtn}
                onPress={() => alert("Redirecting to Razorpay secure checkout...")}
              >
                <Text style={styles.addMoneyText}>+ Add Money via Razorpay</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.subscriptionCard}>
              <View style={styles.subHeader}>
                <MaterialIcons name="bolt" size={24} color="#FBBF24" />
                <Text style={styles.subTitle}>ElectroGo Pro Active</Text>
              </View>
              <Text style={styles.subDesc}>Renews on Oct 14, 2024 • ₹999/yr</Text>
            </View>

            <Text style={styles.sectionHeaderSm}>Saved Payment Methods</Text>
            <View style={styles.savedCard}>
              <MaterialIcons name="credit-card" size={24} color={Colors.white} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.cardText}>HDFC Diners Club •••• 4242</Text>
                <Text style={styles.cardSub}>Expires 12/28 • Primary</Text>
              </View>
              <MaterialIcons name="check-circle" size={20} color={Colors.green500} />
            </View>

            <Text style={styles.sectionHeaderSm}>Recent Transactions</Text>
            {[
              { station: 'Tata Power, Hyderabad', amount: '-₹345.50', date: 'Oct 12, 14:30', status: 'Success' },
              { station: 'Zeon Charging, Kurnool', amount: '-₹890.00', date: 'Oct 10, 09:15', status: 'Success' },
              { station: 'Razorpay Top up', amount: '+₹2,000.00', date: 'Oct 09, 18:00', status: 'Added', isCredit: true },
            ].map((tx, i) => (
              <View key={i} style={styles.txRow}>
                <View style={[styles.txIcon, tx.isCredit && { backgroundColor: 'rgba(48,209,88,0.1)' }]}>
                  <MaterialIcons name={tx.isCredit ? "south-west" : "ev-station"} size={16} color={tx.isCredit ? Colors.green500 : Colors.primary} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.txStation}>{tx.station}</Text>
                  <Text style={styles.txDate}>{tx.date}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[styles.txAmount, tx.isCredit && { color: Colors.green500 }]}>{tx.amount}</Text>
                  <Text style={styles.txStatus}>{tx.status}</Text>
                </View>
              </View>
            ))}
          </ScrollView>
        );

      case 'plugs':
        return (
          <ScrollView showsVerticalScrollIndicator={false} style={styles.modalBody}>
            <Text style={styles.modalHeading}>Plug Types & Adapters</Text>
            <Text style={styles.plugDesc}>
              Select the connector types your vehicle supports. We will automatically filter the map to only show compatible stations.
            </Text>
            
            <Text style={styles.sectionHeaderSm}>Fast Charging (DC)</Text>
            {[
              { name: 'CCS2', sub: 'Standard European/Indian DC Fast', selected: true },
              { name: 'CHAdeMO', sub: 'Nissan/Mitsubishi DC Fast', selected: false, adapter: true },
              { name: 'NACS (Tesla)', sub: 'North American Standard', selected: false },
            ].map((plug, i) => (
              <TouchableOpacity 
                key={`dc-${i}`} 
                style={styles.plugRow}
                onPress={() => togglePlugHandler(plug.name)}
              >
                <MaterialIcons 
                  name="ev-station" 
                  size={24} 
                  color={selectedPlugs.includes(plug.name) ? Colors.primary : Colors.slate500} 
                />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={styles.plugText}>{plug.name}</Text>
                    {plug.adapter && <View style={styles.adapterBadge}><Text style={styles.adapterBadgeText}>Needs Adapter</Text></View>}
                  </View>
                  <Text style={styles.plugSub}>{plug.sub}</Text>
                </View>
                <MaterialIcons 
                  name={selectedPlugs.includes(plug.name) ? "check-circle" : "radio-button-unchecked"} 
                  size={24} 
                  color={selectedPlugs.includes(plug.name) ? Colors.green500 : Colors.slate600} 
                />
              </TouchableOpacity>
            ))}

            <Text style={styles.sectionHeaderSm}>Slow Charging (AC)</Text>
            {[
              { name: 'Type 2', sub: 'Standard AC Fast', selected: true },
              { name: 'Type 1', sub: 'Older AC Standard', selected: false },
              { name: '15A Wall Socket', sub: 'Standard Indian Plug', selected: true },
            ].map((plug, i) => (
              <TouchableOpacity 
                key={`ac-${i}`} 
                style={styles.plugRow}
                onPress={() => togglePlugHandler(plug.name)}
              >
                <MaterialIcons 
                  name="electrical-services" 
                  size={24} 
                  color={selectedPlugs.includes(plug.name) ? Colors.primary : Colors.slate500} 
                />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.plugText}>{plug.name}</Text>
                  <Text style={styles.plugSub}>{plug.sub}</Text>
                </View>
                <MaterialIcons 
                  name={selectedPlugs.includes(plug.name) ? "check-circle" : "radio-button-unchecked"} 
                  size={24} 
                  color={selectedPlugs.includes(plug.name) ? Colors.green500 : Colors.slate600} 
                />
              </TouchableOpacity>
            ))}
          </ScrollView>
        );

      case 'charging':
        return (
          <ScrollView showsVerticalScrollIndicator={false} style={styles.modalBody}>
            <Text style={styles.modalHeading}>Charging Preferences</Text>
            
            <View style={styles.toggleRow}>
              <View style={{ flex: 1, paddingRight: 20 }}>
                <Text style={styles.toggleLabel}>Prioritize High-Speed</Text>
                <Text style={styles.toggleDesc}>Route planner will prefer 50kW+ chargers even if slightly off-route.</Text>
              </View>
              <Switch 
                value={prioritizeHighSpeed} 
                onValueChange={setPrioritizeHighSpeed}
                trackColor={{ true: Colors.primary }} 
              />
            </View>
            <View style={styles.toggleRow}>
              <View style={{ flex: 1, paddingRight: 20 }}>
                <Text style={styles.toggleLabel}>Avoid Busy Hubs</Text>
                <Text style={styles.toggleDesc}>Skip stations where live occupancy &gt; 80%.</Text>
              </View>
              <Switch 
                value={avoidBusyHubs} 
                onValueChange={setAvoidBusyHubs}
                trackColor={{ true: Colors.primary }} 
              />
            </View>

            <Text style={styles.sectionHeaderSm}>Minimum Battery Rules</Text>
            <View style={styles.sliderContainer}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 }}>
                <Text style={styles.infoLabel}>Arrive at Station SOC</Text>
                <Text style={styles.infoValue}>{stationSocBoundary}%</Text>
              </View>
              {/* Mock Slider - in a real app this would use @react-native-community/slider */}
              <TouchableOpacity 
                activeOpacity={1}
                onPress={(evt) => {
                  const percent = Math.round((evt.nativeEvent.locationX / 300) * 40) + 5; // Simple mock: 5-45%
                  setStationSocBoundary(percent);
                }}
                style={styles.mockSlider}
              >
                <View style={[styles.mockSliderFill, { width: `${stationSocBoundary}%` }]} />
                <View style={[styles.mockSliderThumb, { left: `${stationSocBoundary}%` }]} />
              </TouchableOpacity>
            </View>
            
            <View style={styles.sliderContainer}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 }}>
                <Text style={styles.infoLabel}>Arrive at Destination SOC</Text>
                <Text style={styles.infoValue}>{destinationSocBoundary}%</Text>
              </View>
              <TouchableOpacity 
                activeOpacity={1}
                onPress={(evt) => {
                  const percent = Math.round((evt.nativeEvent.locationX / 300) * 40) + 10; // Simple mock: 10-50%
                  setDestinationSocBoundary(percent);
                }}
                style={styles.mockSlider}
              >
                <View style={[styles.mockSliderFill, { width: `${destinationSocBoundary}%` }]} />
                <View style={[styles.mockSliderThumb, { left: `${destinationSocBoundary}%` }]} />
              </TouchableOpacity>
            </View>

            <Text style={styles.sectionHeaderSm}>Preferred Networks</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {['Tata Power', 'Zeon', 'Jio-bp', 'ChargeZone', 'Statiq'].map((net, i) => {
                const isActive = preferredNetworks.includes(net);
                return (
                  <TouchableOpacity 
                    key={i} 
                    style={[styles.networkBadge, isActive && styles.networkBadgeActive]}
                    onPress={() => toggleNetworkHandler(net)}
                  >
                    <Text style={[styles.networkBadgeText, isActive && styles.networkBadgeTextActive]}>{net}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        );

      case 'garage':
        return (
          <ScrollView showsVerticalScrollIndicator={false} style={styles.modalBody}>
            <Text style={styles.modalHeading}>My Vehicles</Text>
            {vehicles.map((v, i) => (
              <View key={i} style={styles.garageModalCardDetailed}>
                <View style={styles.gmdHeader}>
                  <View style={styles.garageModalIconLg}>
                    <MaterialIcons name="directions-car" size={36} color={Colors.primary} />
                  </View>
                  <View style={{ flex: 1, marginLeft: 16 }}>
                    <Text style={styles.gModalMake}>{v.make}</Text>
                    <Text style={styles.gModalModelLg}>{v.model}</Text>
                    <View style={styles.colorTag}>
                      <View style={[styles.colorDot, { backgroundColor: '#0B4D53' }]} />
                      <Text style={styles.colorName}>{v.color || 'Default'}</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.gmdGrid}>
                  <View style={styles.gmdCell}>
                    <Text style={styles.gmdCellVal}>{v.battery_capacity_kwh} <Text style={styles.gmdCellUnit}>kWh</Text></Text>
                    <Text style={styles.gmdCellLabel}>Battery Size</Text>
                  </View>
                  <View style={styles.gmdCell}>
                    <Text style={styles.gmdCellVal}>{v.max_range_km} <Text style={styles.gmdCellUnit}>km</Text></Text>
                    <Text style={styles.gmdCellLabel}>Est. Range</Text>
                  </View>
                  <View style={styles.gmdCell}>
                    <Text style={styles.gmdCellVal}>{v.plug_type}</Text>
                    <Text style={styles.gmdCellLabel}>DC Port</Text>
                  </View>
                  <View style={styles.gmdCell}>
                    <Text style={[styles.gmdCellVal, { color: Colors.green500 }]}>{v.current_soc}%</Text>
                    <Text style={styles.gmdCellLabel}>Live SOC</Text>
                  </View>
                </View>

                <View style={styles.gmdFooter}>
                  <Text style={styles.gmdFooterText}>VIN: {v.vin}</Text>
                  <Text style={styles.gmdFooterText}>ODO: {v.odometer}</Text>
                </View>
              </View>
            ))}
            
            <TouchableOpacity 
              style={styles.addVehicleBtnLg}
              disabled={isAdding}
              onPress={handleAddVehicle}
            >
              <MaterialIcons name={isAdding ? "hourglass-empty" : "add"} size={24} color={Colors.white} />
              <Text style={styles.addVehicleTextLg}>
                {isAdding ? "Registering..." : "Register New Vehicle"}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        );

      case 'notifications':
        return (
          <ScrollView showsVerticalScrollIndicator={false} style={styles.modalBody}>
            <Text style={styles.modalHeading}>Notifications</Text>
            
            <View style={styles.toggleRowBorder}>
              <View style={{ flex: 1, paddingRight: 20 }}>
                <Text style={styles.toggleLabel}>Push Notifications</Text>
                <Text style={styles.toggleDesc}>Receive alerts on your device.</Text>
              </View>
              <Switch value={pushEnabled} onValueChange={setPushEnabled} trackColor={{ true: Colors.primary }} />
            </View>
            
            <View style={styles.toggleRowBorder}>
              <View style={{ flex: 1, paddingRight: 20 }}>
                <Text style={styles.toggleLabel}>SMS Alerts</Text>
                <Text style={styles.toggleDesc}>Critical charging updates via text message.</Text>
              </View>
              <Switch value={smsEnabled} onValueChange={setSmsEnabled} trackColor={{ true: Colors.primary }} />
            </View>

            <Text style={styles.sectionHeaderSm}>Alert Triggers</Text>
            {[
              { label: 'Charging Complete (100%)', state: true },
              { label: 'Session Reached Target SOC', state: true },
              { label: 'Idle Fees Warning', state: true },
              { label: 'Hardware Fault / Disconnect', state: true },
              { label: 'Community Feed Mentions', state: false },
              { label: 'New Station Added Near You', state: false },
            ].map((item, i) => (
              <View key={i} style={styles.checkRow}>
                <MaterialIcons name={item.state ? "check-box" : "check-box-outline-blank"} size={22} color={item.state ? Colors.primary : Colors.slate500} />
                <Text style={styles.checkLabel}>{item.label}</Text>
              </View>
            ))}
          </ScrollView>
        );

      case 'security':
        return (
          <ScrollView showsVerticalScrollIndicator={false} style={styles.modalBody}>
            <Text style={styles.modalHeading}>Privacy & Security</Text>
            
            <View style={styles.toggleRowBorder}>
              <View style={{ flex: 1, paddingRight: 20 }}>
                <Text style={styles.toggleLabel}>Biometric Unlock FaceID</Text>
                <Text style={styles.toggleDesc}>Require FaceID to open ElectroGo.</Text>
              </View>
              <Switch value={biometrics} onValueChange={setBiometrics} trackColor={{ true: Colors.primary }} />
            </View>

            <TouchableOpacity 
              style={styles.basicActionRow}
              onPress={() => alert("Redirecting to secure password reset portal...")}
            >
              <MaterialIcons name="lock-reset" size={22} color={Colors.slate400} />
              <Text style={styles.basicActionText}>Change Password</Text>
              <MaterialIcons name="chevron-right" size={22} color={Colors.slate500} />
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.basicActionRow}
              onPress={() => alert("Two-Factor Authentication (2FA) settings are currently managed via email verification.")}
            >
              <MaterialIcons name="phonelink-setup" size={22} color={Colors.slate400} />
              <Text style={styles.basicActionText}>Two-Factor Authentication (2FA)</Text>
              <Text style={styles.basicActionBadgeOk}>Enabled</Text>
              <MaterialIcons name="chevron-right" size={22} color={Colors.slate500} />
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.basicActionRow}
              onPress={handleConnectGoogle}
              disabled={isGoogleConnected}
            >
              <MaterialIcons name="account-circle" size={22} color={isGoogleConnected ? Colors.green500 : Colors.slate400} />
              <Text style={styles.basicActionText}>Connect Google Account</Text>
              {isGoogleConnected ? (
                <Text style={styles.basicActionBadgeOk}>Connected</Text>
              ) : (
                <MaterialIcons name="chevron-right" size={22} color={Colors.slate500} />
              )}
            </TouchableOpacity>

            <Text style={styles.sectionHeaderSm}>Data Control</Text>
            
            <TouchableOpacity style={styles.basicActionRow}>
              <MaterialIcons name="share-location" size={22} color={Colors.slate400} />
              <Text style={styles.basicActionText}>Share anonymous trip data</Text>
              <Switch 
                value={shareDataEnabled} 
                onValueChange={setShareDataEnabled}
                trackColor={{ true: Colors.primary }} 
              />
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.basicActionRow, { marginTop: 40 }]}
              onPress={() => {
                const msg = Platform.OS === 'web' 
                  ? "Are you sure you want to delete your account? This action is IRREVERSIBLE."
                  : "Delete Account?";
                if (confirm(msg)) {
                  alert("Account deletion request submitted. Our team will contact you in 24-48 hours.");
                }
              }}
            >
              <MaterialIcons name="delete-forever" size={22} color={Colors.red500} />
              <Text style={[styles.basicActionText, { color: Colors.red500 }]}>Delete Account</Text>
            </TouchableOpacity>
          </ScrollView>
        );

      default:
        return (
          <View style={styles.modalBody}>
            <Text style={styles.modalHeading}>{PREFERENCES.find(p => p.id === activeModal)?.label}</Text>
            <Text style={styles.comingSoonText}>Coming soon.</Text>
          </View>
        );
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* ── Header ── */}
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.headerButton}
            onPress={() => setActiveModal('personal')}
          >
            <MaterialIcons name="settings" size={22} color={Colors.slate400} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Profile</Text>
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <MaterialIcons name="logout" size={18} color="#FF453A" />
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: 100 }} />
        ) : (
          <>
            {/* ── Identity Plate ── */}
            <View style={styles.profileSection}>
              <View style={styles.avatarWrapper}>
                <Image
                  source={{
                    uri: profileData?.avatar_url || user?.user_metadata?.avatar_url || 'https://api.dicebear.com/7.x/avataaars/png?seed=Rahul&backgroundColor=b6e3f4',
                  }}
                  style={styles.avatar}
                />
                <TouchableOpacity 
                  style={styles.editBadge}
                  onPress={() => alert("Photo library access required to change profile picture.")}
                >
                  <MaterialIcons name="edit" size={12} color={Colors.white} />
                </TouchableOpacity>
              </View>
              <Text style={styles.profileName}>{displayName}</Text>
              {displayUsername && (
                <Text style={styles.profileUsername}>@{displayUsername}</Text>
              )}
              <Text style={styles.profileEmail}>{displayEmail}</Text>
              <View style={styles.proBadge}>
                <MaterialIcons name="bolt" size={12} color="#FFD700" />
                <Text style={styles.proBadgeText}>EV Enthusiast</Text>
              </View>
            </View>

            {/* ── Stats Row ── */}
            <View style={styles.statsRow}>
              {stats.map((stat, i) => (
                <React.Fragment key={stat.label}>
                  {i > 0 && <View style={styles.statDivider} />}
                  <View style={styles.statItem}>
                    <Text style={styles.statValue}>{stat.value}</Text>
                    <Text style={styles.statLabel}>{stat.label}</Text>
                  </View>
                </React.Fragment>
              ))}
            </View>

            {/* ── My Garage ── */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>My Garage</Text>
              <TouchableOpacity 
                style={styles.garageCard} 
                activeOpacity={0.7}
                onPress={() => setActiveModal('garage')}
              >
                <View style={styles.garageIcon}>
                  <MaterialIcons name="directions-car" size={22} color={Colors.primary} />
                </View>
                <View style={styles.garageInfo}>
                  <Text style={styles.garageName}>
                    {vehicles[0]?.make} {vehicles[0]?.model}
                  </Text>
                  <View style={styles.garageStatus}>
                    <View style={styles.connectedDot} />
                    <Text style={styles.connectedText}>Connected • {vehicles[0]?.current_soc}% SOC</Text>
                  </View>
                </View>
                <MaterialIcons name="chevron-right" size={22} color={Colors.slate500} />
              </TouchableOpacity>
            </View>

            {/* ── Pro Upsell Banner ── */}
            <TouchableOpacity 
              style={styles.proBanner} 
              activeOpacity={0.85}
              onPress={() => alert("ElectroGo Pro: Yearly subscription for ₹999. Includes live telemetry, detailed analytics, and premium offline maps.")}
            >
              <View style={styles.proBannerLeft}>
                <View style={styles.proBannerIconCircle}>
                  <MaterialIcons name="bolt" size={22} color="#FFD700" />
                </View>
                <View>
                  <Text style={styles.proBannerTitle}>⚡ Upgrade to ElectroGo Pro</Text>
                  <Text style={styles.proBannerSub}>Unlock live battery telemetry & offline maps</Text>
                </View>
              </View>
              <MaterialIcons name="arrow-forward-ios" size={14} color="rgba(255,255,255,0.5)" />
            </TouchableOpacity>

            {/* ── Account Preferences ── */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Account Setup</Text>
              <View style={styles.preferencesGroup}>
                {PREFERENCES.map((pref, idx) => (
                  <TouchableOpacity
                    key={pref.id}
                    onPress={() => setActiveModal(pref.id)}
                    style={[styles.prefRow, idx !== PREFERENCES.length - 1 && styles.prefRowBorder]}
                  >
                    <View style={styles.prefLeft}>
                      <View style={styles.prefIcon}>
                        <MaterialIcons name={pref.icon} size={18} color={Colors.primary} />
                      </View>
                      <Text style={styles.prefLabel}>{pref.label}</Text>
                    </View>
                    <MaterialIcons name="chevron-right" size={22} color={Colors.slate500} />
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={{ height: 120 }} />
          </>
        )}
      </ScrollView>

      {/* ── Bottom Sheet Modal ── */}
      <Modal
        visible={activeModal !== null}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setActiveModal(null)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={styles.modalDismissArea} onPress={() => setActiveModal(null)} />
          <View style={[styles.modalContentWrapper, { height: '80%' }]}>
            <View style={styles.modalDragHandle} />
            <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setActiveModal(null)}>
              <MaterialIcons name="close" size={24} color={Colors.slate400} />
            </TouchableOpacity>
            {renderModalContent()}
          </View>
        </View>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.black },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl, paddingTop: 56, paddingBottom: Spacing.md,
  },
  headerButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: Colors.white },
  logoutBtn: {
    width: 36, height: 36, borderRadius: 12, backgroundColor: 'rgba(255,69,58,0.1)',
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,69,58,0.2)',
  },
  profileSection: { alignItems: 'center', paddingVertical: Spacing.lg },
  avatarWrapper: { position: 'relative', marginBottom: Spacing.md },
  avatar: { width: 96, height: 96, borderRadius: 48, borderWidth: 3, borderColor: 'rgba(59,130,246,0.3)' },
  editBadge: {
    position: 'absolute', bottom: 2, right: 2, backgroundColor: Colors.primary,
    width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: Colors.black,
  },
  profileName: { fontSize: 22, fontWeight: '800', color: Colors.white },
  profileUsername: { fontSize: 14, fontWeight: '600', color: Colors.primary, marginTop: 2 },
  profileEmail: { fontSize: 13, fontWeight: '500', color: Colors.slate400, marginTop: 2 },
  proBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(59,130,246,0.1)',
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, marginTop: 8,
    borderWidth: 1, borderColor: 'rgba(59,130,246,0.2)',
  },
  proBadgeText: { fontSize: 11, fontWeight: '700', color: Colors.primary },
  statsRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 16,
    marginHorizontal: Spacing.xl, marginBottom: Spacing.md, backgroundColor: '#1a1a2e',
    borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)',
  },
  statItem: { flex: 1, alignItems: 'center' },
  statDivider: { width: 1, height: 28, backgroundColor: 'rgba(255,255,255,0.08)' },
  statValue: { fontSize: 20, fontWeight: '800', color: Colors.primary },
  statLabel: { fontSize: 10, fontWeight: '600', color: Colors.slate500, textTransform: 'uppercase', letterSpacing: 1, marginTop: 2 },
  section: { paddingHorizontal: Spacing.xl, marginTop: Spacing.lg },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: Colors.white, marginBottom: 12 },
  garageCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#1a1a2e', borderRadius: 16,
    padding: 14, gap: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)',
  },
  garageIcon: {
    width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(59,130,246,0.12)',
    alignItems: 'center', justifyContent: 'center',
  },
  garageInfo: { flex: 1 },
  garageName: { fontSize: 15, fontWeight: '700', color: '#E2E8F0', marginBottom: 3 },
  garageStatus: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  connectedDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#30D158' },
  connectedText: { fontSize: 11, fontWeight: '600', color: '#E2E8F0' },
  proBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginHorizontal: Spacing.xl, marginTop: Spacing.xl, backgroundColor: '#1e1040',
    borderRadius: 16, padding: 16, borderWidth: 1.5, borderColor: 'rgba(139,92,246,0.3)', ...Shadows.lg,
  },
  proBannerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  proBannerIconCircle: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(139,92,246,0.2)',
    alignItems: 'center', justifyContent: 'center',
  },
  proBannerTitle: { fontSize: 14, fontWeight: '800', color: Colors.white, marginBottom: 2 },
  proBannerSub: { fontSize: 11, fontWeight: '500', color: 'rgba(255,255,255,0.5)' },
  preferencesGroup: { backgroundColor: '#1a1a2e', borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)' },
  prefRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14 },
  prefRowBorder: { borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.04)' },
  prefLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  prefIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: 'rgba(59,130,246,0.1)', alignItems: 'center', justifyContent: 'center' },
  prefLabel: { fontSize: 14, fontWeight: '600', color: '#E2E8F0' },

  // Modals Core
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  modalDismissArea: { flex: 1 },
  modalContentWrapper: { backgroundColor: '#111827', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 60, borderWidth: 1, borderColor: '#1F2937' },
  modalDragHandle: { width: 40, height: 4, backgroundColor: '#374151', borderRadius: 2, alignSelf: 'center', marginBottom: 20 },
  modalCloseBtn: { position: 'absolute', top: 20, right: 20, zIndex: 10 },
  modalBody: { flex: 1 },
  modalHeading: { fontSize: 24, fontWeight: '800', color: Colors.white, marginBottom: 24 },
  sectionHeaderSm: { fontSize: 13, fontWeight: '800', color: Colors.slate500, letterSpacing: 1, textTransform: 'uppercase', marginTop: 20, marginBottom: 12 },

  // Personal Info UI
  infoBlock: { marginBottom: 20, borderBottomWidth: 1, borderBottomColor: '#1F2937', paddingBottom: 16 },
  infoLabel: { fontSize: 13, color: Colors.slate400, marginBottom: 6 },
  infoValue: { fontSize: 16, color: Colors.white, fontWeight: '600' },
  verifiedRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  verifiedBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.green500, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, gap: 4 },
  verifiedText: { fontSize: 10, color: Colors.white, fontWeight: '700' },

  // Wallet UI
  walletCard: { backgroundColor: 'rgba(99, 102, 241, 0.1)', borderRadius: 20, padding: 24, marginBottom: 20, borderWidth: 1, borderColor: 'rgba(99, 102, 241, 0.3)' },
  walletHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  walletLabel: { fontSize: 14, color: '#A5B4FC', fontWeight: '600' },
  walletBalance: { fontSize: 42, color: Colors.white, fontWeight: '900', marginBottom: 6 },
  walletAutoReload: { fontSize: 12, color: Colors.green500, fontWeight: '500', marginBottom: 20 },
  addMoneyBtn: { backgroundColor: '#6366F1', paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  addMoneyText: { color: Colors.white, fontWeight: '800', fontSize: 15 },
  
  subscriptionCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: 'rgba(251, 191, 36, 0.1)', padding: 16, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(251, 191, 36, 0.2)' },
  subHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  subTitle: { color: '#FBBF24', fontSize: 14, fontWeight: '700' },
  subDesc: { color: Colors.slate400, fontSize: 12, marginTop: 4 },

  savedCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1F2937', padding: 16, borderRadius: 16, borderWidth: 1, borderColor: '#374151' },
  cardText: { color: Colors.white, fontSize: 15, fontWeight: '600' },
  cardSub: { color: Colors.slate400, fontSize: 12, marginTop: 4 },

  txRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#1F2937' },
  txIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(59,130,246,0.1)', alignItems: 'center', justifyContent: 'center' },
  txStation: { color: Colors.white, fontSize: 15, fontWeight: '600', marginBottom: 2 },
  txDate: { color: Colors.slate400, fontSize: 12 },
  txAmount: { color: Colors.white, fontSize: 15, fontWeight: '700', marginBottom: 2 },
  txStatus: { color: Colors.slate500, fontSize: 12 },

  // Plug UI
  plugDesc: { color: Colors.slate400, fontSize: 14, marginBottom: 10, lineHeight: 20 },
  plugRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#1F2937' },
  plugText: { color: Colors.white, fontSize: 16, fontWeight: '600' },
  plugSub: { color: Colors.slate400, fontSize: 13, marginTop: 2 },
  adapterBadge: { backgroundColor: 'rgba(245, 158, 11, 0.2)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, borderWidth: 1, borderColor: 'rgba(245, 158, 11, 0.5)' },
  adapterBadgeText: { color: '#F59E0B', fontSize: 10, fontWeight: '700' },

  // Charging Settings UI
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 16 },
  toggleRowBorder: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#1F2937' },
  toggleLabel: { color: Colors.white, fontSize: 16, fontWeight: '600', marginBottom: 4 },
  toggleDesc: { color: Colors.slate400, fontSize: 13, lineHeight: 18 },
  sliderContainer: { marginBottom: 24 },
  mockSlider: { height: 8, backgroundColor: '#374151', borderRadius: 4, position: 'relative' },
  mockSliderFill: { position: 'absolute', height: '100%', backgroundColor: Colors.primary, borderRadius: 4 },
  mockSliderThumb: { position: 'absolute', width: 20, height: 20, backgroundColor: Colors.white, borderRadius: 10, top: -6, marginLeft: -10, ...Shadows.sm },
  networkBadge: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#1F2937', borderWidth: 1, borderColor: '#374151' },
  networkBadgeActive: { backgroundColor: 'rgba(59,130,246,0.1)', borderColor: Colors.primary },
  networkBadgeText: { color: Colors.slate400, fontSize: 13, fontWeight: '600' },
  networkBadgeTextActive: { color: Colors.primary },

  // Garage Detailed UI
  garageModalCardDetailed: { backgroundColor: '#1F2937', borderRadius: 20, padding: 20, marginBottom: 20, borderWidth: 1, borderColor: '#374151' },
  gmdHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  garageModalIconLg: { width: 64, height: 64, borderRadius: 16, backgroundColor: 'rgba(59,130,246,0.15)', alignItems: 'center', justifyContent: 'center' },
  gModalMake: { color: Colors.slate400, fontSize: 14, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 1 },
  gModalModelLg: { color: Colors.white, fontSize: 24, fontWeight: '800', marginBottom: 6 },
  colorTag: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  colorDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  colorName: { color: Colors.slate400, fontSize: 12, fontWeight: '500' },
  gmdGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 20 },
  gmdCell: { width: '47%', backgroundColor: '#111827', padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#374151' },
  gmdCellVal: { color: Colors.white, fontSize: 20, fontWeight: '800', marginBottom: 2 },
  gmdCellUnit: { color: Colors.slate400, fontSize: 12, fontWeight: '600' },
  gmdCellLabel: { color: Colors.slate500, fontSize: 11, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  gmdFooter: { borderTopWidth: 1, borderTopColor: '#374151', paddingTop: 16, flexDirection: 'row', justifyContent: 'space-between' },
  gmdFooterText: { color: Colors.slate400, fontSize: 12, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  addVehicleBtnLg: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 16, borderRadius: 16, backgroundColor: Colors.primary, ...Shadows.md },
  addVehicleTextLg: { fontSize: 16, fontWeight: '700', color: Colors.white, marginLeft: 8 },

  // generic
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  checkLabel: { color: Colors.white, fontSize: 15, fontWeight: '500' },
  basicActionRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#1F2937', gap: 12 },
  basicActionText: { flex: 1, color: Colors.white, fontSize: 16, fontWeight: '500' },
  basicActionBadgeOk: { color: Colors.green500, fontSize: 12, fontWeight: '700', backgroundColor: 'rgba(48,209,88,0.1)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  comingSoonText: { color: Colors.slate400, fontSize: 15, fontStyle: 'italic' }
});
