import React, { useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Image as ExpoImage } from 'expo-image';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Shadows, BorderRadius, Spacing } from '../theme';
import { useNavigation } from '@react-navigation/native';

const CATEGORIES = ['Feed', 'Leaderboard', 'My Efficiency', 'Contests'];

// ── Car Models for Tribalism ──
const CAR_MODELS = [
  'Tata Nexon EV', 'MG ZS EV', 'BYD Atto 3', 'Hyundai Ioniq 5',
  'Tata Tiago EV', 'Mahindra XUV400', 'Ather 450X', 'Ola S1 Pro',
];

// ── Leaderboard Data ──
const MOCK_LEADERBOARD = [
  { user_id: 'u1', username: 'EcoRider', carModel: 'Tata Nexon EV', level: 53, trend: 'up' as const, total_saved: 598, global_rank: 1 },
  { user_id: 'u2', username: 'Sarah M.', carModel: 'Hyundai Ioniq 5', level: 48, trend: 'up' as const, total_saved: 541, global_rank: 2 },
  { user_id: 'u3', username: 'VoltKing', carModel: 'MG ZS EV', level: 45, trend: 'down' as const, total_saved: 487, global_rank: 3 },
  { user_id: 'u4', username: 'Driver_930', carModel: 'BYD Atto 3', level: 39, trend: 'up' as const, total_saved: 423, global_rank: 4 },
  { user_id: 'u5', username: 'GreenMachine', carModel: 'Tata Tiago EV', level: 36, trend: 'down' as const, total_saved: 389, global_rank: 5 },
  { user_id: 'u6', username: 'ChargePro', carModel: 'Mahindra XUV400', level: 34, trend: 'up' as const, total_saved: 356, global_rank: 6 },
  { user_id: 'u7', username: 'Sparky_EV', carModel: 'Ather 450X', level: 31, trend: 'up' as const, total_saved: 312, global_rank: 7 },
  { user_id: 'u8', username: 'NexonLover', carModel: 'Tata Nexon EV', level: 28, trend: 'down' as const, total_saved: 287, global_rank: 8 },
  { user_id: 'u9', username: 'RangeAnxiety0', carModel: 'Citroen eC3', level: 24, trend: 'up' as const, total_saved: 243, global_rank: 9 },
  { user_id: 'u10', username: 'SilentRider', carModel: 'BMW iX1', level: 21, trend: 'down' as const, total_saved: 198, global_rank: 10 },
];

const CURRENT_USER_RANK = {
  user_id: 'user-current',
  username: 'Alex Johnson',
  carModel: 'Tata Nexon EV',
  avatar: 'https://api.dicebear.com/7.x/avataaars/png?seed=Alex&backgroundColor=b6e3f4',
  level: 14,
  trend: 'up' as const,
  total_saved: 142,
  global_rank: 854,
};

// ── Live Alerts (replaces Stories) ──
const LIVE_ALERTS = [
  { id: '0', name: 'Your Trip', image: 'https://api.dicebear.com/7.x/avataaars/png?seed=Alex&backgroundColor=b6e3f4', type: 'trip', label: '🟢 Active' },
  { id: '1', name: 'Sarah M.', image: 'https://api.dicebear.com/7.x/avataaars/png?seed=Sarah&backgroundColor=c0aede', type: 'trip', label: '🟢 Driving' },
  { id: '2', name: 'ChargePro', image: 'https://api.dicebear.com/7.x/avataaars/png?seed=Charger&backgroundColor=ffd5dc', type: 'broken', label: '🔴 Alert' },
  { id: '3', name: 'VoltKing', image: 'https://api.dicebear.com/7.x/avataaars/png?seed=Volt&backgroundColor=d1d4f9', type: 'new_station', label: '🔵 New' },
  { id: '4', name: 'EcoRider', image: 'https://api.dicebear.com/7.x/avataaars/png?seed=Eco&backgroundColor=b6e3f4', type: 'trip', label: '🟢 Active' },
  { id: '5', name: 'GreenM.', image: 'https://api.dicebear.com/7.x/avataaars/png?seed=Green&backgroundColor=c0aede', type: 'broken', label: '🔴 Alert' },
];

const ALERT_RING_COLORS: Record<string, string> = {
  trip: '#30D158',
  broken: '#FF453A',
  new_station: Colors.primary,
};

// ── Feed Posts with utility data ──
const POSTS = [
  {
    id: '1',
    author: 'Alex Johnson',
    carModel: 'Tata Nexon EV',
    avatar: 'https://api.dicebear.com/7.x/avataaars/png?seed=Alex&backgroundColor=b6e3f4',
    time: '2 hours ago',
    tag: 'Road Trip',
    text: "Just finished a 600 km road trip from Delhi to Jaipur! The energy optimization tool saved me about 15% battery compared to the standard nav. Highly recommend for long hauls! ⚡️",
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDTuN-kmd13cOdpE18W6oCMCX8yFX5xb10C2ojFXMD0x8n3AhDzrssu7q23i0obFvCqb7c9EgzY1kmdpEQUwfSqawBSNKmlhkVCUbucR4A8VNLv8K7l4ROGj4oLyMx8LtgM1ie8Yd76qdlF7buqYRhP808-DYL8IImDAHZfhjfORMNvEYo5Or4PjE0EELNvbmwriI-3EJItmtG9u_tRceQa-Bk6e5cEGyuxVnJ_J1z7MviRrA_xvy0KelQbfz0gkXnydJ6DhOH6mt2y',
    likes: 128,
    comments: 24,
    liked: true,
    station_id: null, // No Route Here for trip posts
  },
  {
    id: '2',
    author: 'ChargePro',
    carModel: 'MG ZS EV',
    avatar: 'https://api.dicebear.com/7.x/avataaars/png?seed=Charger&backgroundColor=ffd5dc',
    time: '5 hours ago',
    tag: 'New Station',
    text: "New Tata Power superchargers finally online at Cyber Hub, Gurugram! 8 stalls available. Speed looks solid at 250kW DC. No lines as of 2 PM. 🔌",
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAipeDH-V4U-kBv2tHILaVLm7BdqHmOitdNS8qs7YpluR_bnpoDuyTypJDhF9Yjiodt-_j6RJA8tLERaecd6w4m10XeILL0kAapWH1_GDCXiSYnL6jzzcBEQQ5rC3GChwmOFthWmKmV2nAhqBwv3WyzYJyocgmtzMg496nu2uSEwweDCwZPwCyE949GsceaM7Jgs0_EPH8AYt8UcnFFh71I3QgDp_swWH4UaNEUSfCK3J497YO_KX9e56YQJY59Czc3H4gUQ4GsicQa',
    likes: 56,
    comments: 12,
    liked: false,
    station_id: 'station-cyber-hub', // Has Route Here!
  },
  {
    id: '3',
    author: 'VoltKing',
    carModel: 'Hyundai Ioniq 5',
    avatar: 'https://api.dicebear.com/7.x/avataaars/png?seed=Volt&backgroundColor=d1d4f9',
    time: '8 hours ago',
    tag: '⚠️ Broken Charger',
    text: "Heads up — the Adani 60kW charger at NH44 Toll Plaza (Sonipat) is out of service again. Both connectors showing error. Already reported to the operator.",
    image: null,
    likes: 93,
    comments: 31,
    liked: false,
    station_id: 'station-nh44-sonipat', // Has Route Here!
  },
  {
    id: '4',
    author: 'GreenMachine',
    carModel: 'Tata Tiago EV',
    avatar: 'https://api.dicebear.com/7.x/avataaars/png?seed=Green&backgroundColor=c0aede',
    time: '12 hours ago',
    tag: 'Tip',
    text: "Pro tip for Tiago EV owners: Switch to Eco mode on expressways. I got 185 km on a single charge from Noida to Agra. Regen set to Level 3 does wonders on the Yamuna Expressway! 🌿",
    image: null,
    likes: 214,
    comments: 47,
    liked: true,
    station_id: null,
  },
];

// ── Podium colors for top 3 ──
const PODIUM_COLORS: Record<number, { bg: string; border: string; medal: string }> = {
  1: { bg: 'rgba(255, 215, 0, 0.12)', border: 'rgba(255, 215, 0, 0.35)', medal: '#FFD700' },
  2: { bg: 'rgba(192, 192, 192, 0.10)', border: 'rgba(192, 192, 192, 0.30)', medal: '#C0C0C0' },
  3: { bg: 'rgba(205, 127, 50, 0.10)', border: 'rgba(205, 127, 50, 0.30)', medal: '#CD7F32' },
};

// ── Animated PostCard (extracted for FlashList + Reanimated) ──
const AnimatedTouchable = Animated.createAnimatedComponent(TouchableOpacity);

function PostCard({ post, navigation }: { post: typeof POSTS[0]; navigation: any }) {
  const [liked, setLiked] = React.useState(post.liked);
  const [likeCount, setLikeCount] = React.useState(post.likes);
  const likeScale = useSharedValue(1);

  const likeAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: likeScale.value }],
  }));

  const handleLikePress = () => {
    const newLiked = !liked;
    setLiked(newLiked);
    setLikeCount(prev => newLiked ? prev + 1 : prev - 1);
    
    likeScale.value = withSpring(1.35, { damping: 4, stiffness: 300 }, () => {
      likeScale.value = withSpring(1);
    });
  };

  const handleRouteHere = () => {
    if (post.station_id) {
      navigation.navigate('Trip', { 
        destination: post.tag === '⚠️ Broken Charger' ? 'Alternative Charger' : 'Supercharger',
        autoPlan: true 
      });
    }
  };

  return (
    <View style={styles.postCard}>
      {/* Post Header */}
      <View style={styles.postHeader}>
        <View style={styles.postAuthorRow}>
          <ExpoImage source={{ uri: post.avatar }} style={styles.postAvatar} contentFit="cover" transition={200} />
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={styles.postAuthor}>{post.author}</Text>
              <View style={styles.postCarTag}>
                <Text style={styles.postCarTagText}>{post.carModel}</Text>
              </View>
            </View>
            <Text style={styles.postMeta}>
              {post.time} • <Text style={styles.postTag}>{post.tag}</Text>
            </Text>
          </View>
        </View>
        <TouchableOpacity onPress={() => alert('Post options')}>
          <MaterialIcons name="more-horiz" size={24} color={Colors.slate400} />
        </TouchableOpacity>
      </View>

      {/* Text */}
      <Text style={styles.postText}>{post.text}</Text>

      {/* Route Here */}
      {post.station_id && (
        <TouchableOpacity 
          style={styles.routeHerePill} 
          activeOpacity={0.8}
          onPress={handleRouteHere}
        >
          <MaterialIcons name="navigation" size={14} color={Colors.white} />
          <Text style={styles.routeHereText}>📍 Route Here</Text>
        </TouchableOpacity>
      )}

      {/* Image (expo-image with caching) */}
      {post.image && (
        <ExpoImage source={{ uri: post.image }} style={styles.postImage} contentFit="cover" transition={300} />
      )}

      {/* Actions with Reanimated Like */}
      <View style={styles.postActions}>
        <View style={styles.postActionsLeft}>
          <AnimatedTouchable style={[styles.actionBtn, likeAnimStyle]} onPress={handleLikePress} activeOpacity={0.7}>
            <MaterialIcons name="favorite" size={20} color={liked ? '#FF453A' : Colors.slate500} />
            <Text style={[styles.actionCount, liked && { color: '#FF453A' }]}>{likeCount}</Text>
          </AnimatedTouchable>
          <TouchableOpacity style={styles.actionBtn} onPress={() => alert('Opening comments...')}>
            <MaterialIcons name="chat-bubble-outline" size={20} color={Colors.slate500} />
            <Text style={styles.actionCount}>{post.comments}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn} onPress={() => alert('Sharing post...')}>
            <MaterialIcons name="share" size={20} color={Colors.slate500} />
          </TouchableOpacity>
        </View>
        <TouchableOpacity onPress={() => alert('Post bookmarked!')}>
          <MaterialIcons name="bookmark-border" size={22} color={Colors.slate500} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function CommunityScreen() {
  const [activeCategory, setActiveCategory] = React.useState('Leaderboard');
  const navigation = useNavigation<any>();

  // ── Live Countdown Timer ──
  const [countdown, setCountdown] = React.useState({ h: 14, m: 22, s: 47 });
  React.useEffect(() => {
    const interval = setInterval(() => {
      setCountdown((prev) => {
        let { h, m, s } = prev;
        s -= 1;
        if (s < 0) { s = 59; m -= 1; }
        if (m < 0) { m = 59; h -= 1; }
        if (h < 0) { h = 0; m = 0; s = 0; }
        return { h, m, s };
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);
  const pad = (n: number) => String(n).padStart(2, '0');

  // ── Leaderboard Row Renderer ──
  const renderLeaderboardItem = (item: typeof MOCK_LEADERBOARD[0]) => {
    const isTop3 = item.global_rank <= 3;
    const podium = PODIUM_COLORS[item.global_rank];

    return (
      <View
        key={item.user_id}
        style={[
          styles.leaderboardRow,
          isTop3 && {
            backgroundColor: podium.bg,
            borderWidth: 1,
            borderColor: podium.border,
            borderRadius: 16,
            marginHorizontal: 4,
            marginVertical: 3,
            borderBottomWidth: 1,
            borderBottomColor: podium.border,
          },
        ]}
      >
        <View style={styles.rankCol}>
          {isTop3 ? (
            <View style={[styles.medalBadge, { backgroundColor: `${podium.medal}22` }]}>
              <MaterialIcons name="emoji-events" size={20} color={podium.medal} />
            </View>
          ) : (
            <Text style={styles.rankText}>#{item.global_rank}</Text>
          )}
        </View>

        <View style={styles.playerInfoCol}>
          <ExpoImage
            source={{ uri: `https://api.dicebear.com/7.x/avataaars/png?seed=${item.username}&backgroundColor=b6e3f4` }}
            style={[styles.playerAvatar, isTop3 && { borderWidth: 2, borderColor: podium.medal }]}
            contentFit="cover"
            transition={200}
          />
          <View style={{ flex: 1 }}>
            <Text style={[styles.nameText, isTop3 && { fontWeight: '800' }]}>{item.username}</Text>
            <View style={styles.carTagRow}>
              <View style={styles.carTag}>
                <MaterialIcons name="directions-car" size={10} color={Colors.slate400} />
                <Text style={styles.carTagText}>{item.carModel}</Text>
              </View>
              <View style={styles.levelBadge}>
                <Text style={styles.levelText}>Lvl {item.level}</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.scoreCol}>
          <Text style={styles.scoreValue}>{item.total_saved}</Text>
          <Text style={styles.scoreUnit}>kWh Saved</Text>
          <MaterialIcons
            name={item.trend === 'up' ? 'trending-up' : 'trending-down'}
            size={14}
            color={item.trend === 'up' ? '#30D158' : Colors.red500}
            style={{ marginTop: 2 }}
          />
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* ── Category Tabs ── */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.categoriesRow}
          contentContainerStyle={styles.categoriesContent}
        >
          {CATEGORIES.map((cat) => (
            <TouchableOpacity
              key={cat}
              style={[styles.categoryChip, activeCategory === cat && styles.categoryChipActive]}
              onPress={() => setActiveCategory(cat)}
            >
              <Text style={[styles.categoryText, activeCategory === cat && styles.categoryTextActive]}>
                {cat}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* ═════════════════════════════════════════════ */}
        {/* ══  FEED TAB  ══════════════════════════════ */}
        {/* ═════════════════════════════════════════════ */}
        {activeCategory === 'Feed' ? (
          <>
            {/* ── Live Alerts Header (replaces Stories) ── */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.alertsRow}
              contentContainerStyle={styles.alertsContent}
            >
              {LIVE_ALERTS.map((alertItem) => (
                <TouchableOpacity 
                  key={alertItem.id} 
                  style={styles.alertItem}
                  onPress={() => alert(`Showing alert details for ${alertItem.name}`)}
                >
                  <View style={[styles.alertRing, { borderColor: ALERT_RING_COLORS[alertItem.type] || Colors.slate600 }]}>
                    <ExpoImage source={{ uri: alertItem.image }} style={styles.alertAvatar} contentFit="cover" transition={200} />
                  </View>
                  <Text style={styles.alertName} numberOfLines={1}>{alertItem.name}</Text>
                  <Text style={[styles.alertLabel, { color: ALERT_RING_COLORS[alertItem.type] || Colors.slate500 }]}>{alertItem.label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* ── Posts (FlashList) ── */}
            <View style={[styles.feed, { minHeight: 600 }]}>
              <FlashList
                data={POSTS}
                keyExtractor={(item) => item.id}
                estimatedItemSize={350}
                scrollEnabled={false}
                renderItem={({ item: post }) => (
                  <PostCard post={post} navigation={navigation} />
                )}
              />
            </View>
          </>
        ) : activeCategory === 'Leaderboard' ? (
          /* ═════════════════════════════════════════════ */
          /* ══  LEADERBOARD TAB  ═══════════════════════ */
          /* ═════════════════════════════════════════════ */
          <View style={styles.leaderboardContainer}>
            <View style={styles.lbHeader}>
              <Text style={styles.lbTitle}>⚡ Weekly Eco-Warriors</Text>
              <Text style={styles.lbSubtitle}>Ranked by Regenerative Energy Saved</Text>
              <View style={styles.countdownRow}>
                <MaterialIcons name="timer" size={14} color={Colors.primary} />
                <Text style={styles.countdownText}>Contest ends in <Text style={{ fontWeight: '800', color: Colors.primary }}>2d 14h 30m</Text></Text>
              </View>
            </View>

            <View style={[styles.leaderboardListWrapper, { minHeight: 600 }]}>
              <FlashList
                data={MOCK_LEADERBOARD}
                keyExtractor={(item) => item.user_id}
                estimatedItemSize={72}
                scrollEnabled={false}
                renderItem={({ item }) => renderLeaderboardItem(item)}
              />
            </View>

            {/* Sticky "You" Footer */}
            <View style={styles.pinnedUserRow}>
              <View style={styles.pinnedLabel}>
                <Text style={styles.pinnedLabelText}>YOU</Text>
              </View>
              <View style={styles.rankCol}>
                <Text style={[styles.rankText, { color: Colors.primary, fontWeight: '800' }]}>#{CURRENT_USER_RANK.global_rank}</Text>
              </View>
              <View style={styles.playerInfoCol}>
              <ExpoImage source={{ uri: CURRENT_USER_RANK.avatar }} style={[styles.playerAvatar, { borderWidth: 2, borderColor: Colors.primary }]} contentFit="cover" transition={200} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.nameText, { fontWeight: '700', color: Colors.white }]}>{CURRENT_USER_RANK.username}</Text>
                  <View style={styles.carTagRow}>
                    <View style={styles.carTag}>
                      <MaterialIcons name="directions-car" size={10} color={Colors.slate400} />
                      <Text style={styles.carTagText}>{CURRENT_USER_RANK.carModel}</Text>
                    </View>
                    <View style={styles.levelBadge}>
                      <Text style={styles.levelText}>Lvl {CURRENT_USER_RANK.level}</Text>
                    </View>
                  </View>
                </View>
              </View>
              <View style={styles.scoreCol}>
                <Text style={[styles.scoreValue, { color: '#30D158' }]}>{CURRENT_USER_RANK.total_saved}</Text>
                <Text style={styles.scoreUnit}>kWh Saved</Text>
                <MaterialIcons name="trending-up" size={14} color="#30D158" style={{ marginTop: 2 }} />
              </View>
            </View>
          </View>
        ) : activeCategory === 'My Efficiency' ? (
          /* ═════════════════════════════════════════════ */
          /* ══  EFFICIENCY TAB  ════════════════════════ */
          /* ═════════════════════════════════════════════ */
          <View style={styles.efficiencyContainer}>
            {/* ── Color-coded Metric Cards ── */}
            <View style={styles.statsGrid}>
              {/* kWh Card (Electric Blue) */}
              <View style={[styles.statCard, { borderColor: 'rgba(59,130,246,0.2)' }]}>
                <View style={[styles.statIconCircle, { backgroundColor: 'rgba(59,130,246,0.15)' }]}>
                  <MaterialIcons name="bolt" size={24} color="#3b82f6" />
                </View>
                <Text style={styles.statValue}>142</Text>
                <Text style={styles.statLabel}>kWh Saved</Text>
                <View style={styles.trendRow}>
                  <MaterialIcons name="trending-up" size={12} color="#30D158" />
                  <Text style={styles.trendText}>▲ 8% vs last week</Text>
                </View>
              </View>
              {/* CO₂ Card (Eco Green) */}
              <View style={[styles.statCard, { borderColor: 'rgba(16,185,129,0.2)' }]}>
                <View style={[styles.statIconCircle, { backgroundColor: 'rgba(16,185,129,0.15)' }]}>
                  <MaterialIcons name="eco" size={24} color="#10b981" />
                </View>
                <Text style={[styles.statValue, { color: '#10b981' }]}>84</Text>
                <Text style={styles.statLabel}>kg CO₂ Offset</Text>
                <View style={styles.trendRow}>
                  <MaterialIcons name="trending-up" size={12} color="#30D158" />
                  <Text style={styles.trendText}>▲ 12% vs last week</Text>
                </View>
              </View>
            </View>

            {/* ── Chart Card ── */}
            <View style={styles.chartCard}>
              <View style={styles.chartHeader}>
                <Text style={styles.chartTitle}>Efficiency Trend</Text>
                <View style={styles.chartToggle}>
                  <TouchableOpacity 
                    onPress={() => alert('Switching to Weekly view')}
                    style={[styles.chartToggleItem, { backgroundColor: Colors.primary, borderRadius: 6, paddingHorizontal: 8 }]}
                  >
                    <Text style={styles.chartToggleTextActive}>Week</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    onPress={() => alert('Switching to Monthly view')}
                    style={styles.chartToggleItem}
                  >
                    <Text style={[styles.chartToggleText, { paddingHorizontal: 8 }]}>Month</Text>
                  </TouchableOpacity>
                </View>
              </View>
              {/* Insight text */}
              <Text style={styles.chartInsight}>
                🎉 Great job! You used <Text style={{ color: '#30D158', fontWeight: '700' }}>15% less energy</Text> than the community average this week.
              </Text>

              {/* Chart with target line */}
              <View style={styles.mockChart}>
                {/* Dashed target line at 60% */}
                <View style={styles.targetLine}>
                  <Text style={styles.targetLabel}>Target</Text>
                </View>
                {[40, 65, 30, 80, 50, 90, 60].map((h, i) => {
                  const today = new Date().getDay(); // 0=Sun, 1=Mon...
                  const dayIndex = today === 0 ? 6 : today - 1; // Mon=0 ... Sun=6
                  const isToday = i === dayIndex;
                  return (
                    <View key={i} style={styles.chartBarWrapper}>
                      <View
                        style={[
                          styles.chartBar,
                          { height: `${h}%` },
                          isToday && styles.chartBarToday,
                        ]}
                      />
                      <Text style={[styles.chartLabel, isToday && { color: Colors.white, fontWeight: '800' }]}>
                        {['M', 'T', 'W', 'T', 'F', 'S', 'S'][i]}
                      </Text>
                      {isToday && <View style={styles.todayDot} />}
                    </View>
                  );
                })}
              </View>
            </View>

            {/* ── Recent Eco-Trips ── */}
            <View style={styles.tripsSection}>
              <Text style={styles.tripsTitle}>Recent Eco-Trips</Text>
              {[
                { id: '1', dest: 'Office - Cyber Hub', date: 'Today, 9:15 AM', km: '28 km', saved: '+12', icon: 'work' as const },
                { id: '2', dest: 'Tata Power, NH44', date: 'Yesterday, 3:40 PM', km: '45 km', saved: '+28', icon: 'ev-station' as const },
                { id: '3', dest: 'Home - Sector 62', date: 'Yesterday, 6:20 PM', km: '32 km', saved: '+18', icon: 'home' as const },
                { id: '4', dest: 'Starbucks - Highway 9', date: 'Mar 9, 11:00 AM', km: '12 km', saved: '+6', icon: 'local-cafe' as const },
                { id: '5', dest: 'Delhi → Jaipur', date: 'Mar 8, 6:30 AM', km: '280 km', saved: '+78', icon: 'map' as const },
              ].map((trip) => (
                <View key={trip.id} style={styles.tripRow}>
                  <View style={styles.tripIcon}>
                    <MaterialIcons name={trip.icon} size={18} color={Colors.slate300} />
                  </View>
                  <View style={styles.tripInfo}>
                    <Text style={styles.tripDest}>{trip.dest}</Text>
                    <Text style={styles.tripMeta}>{trip.date} • {trip.km}</Text>
                  </View>
                  <View style={styles.tripSavedBadge}>
                    <Text style={styles.tripSavedText}>{trip.saved} kWh</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        ) : activeCategory === 'Contests' ? (
          /* ═════════════════════════════════════════════ */
          /* ══  CONTESTS TAB  ══════════════════════════ */
          /* ═════════════════════════════════════════════ */
          <View style={styles.contestsContainer}>
            {/* ── HERO: Live Contest Card ── */}
            <View style={styles.heroContest}>
              {/* Header */}
              <View style={styles.contestBannerHeader}>
                <View style={styles.liveBadge}>
                  <View style={styles.liveDot} />
                  <Text style={styles.liveText}>LIVE CONTEST</Text>
                </View>
                <View style={styles.prizeTag}>
                  <MaterialIcons name="card-giftcard" size={12} color="#FFD700" />
                  <Text style={styles.prizeTagText}>500 km Free</Text>
                </View>
              </View>

              <Text style={styles.contestTitle}>⚡ Weekend Eco-Warrior</Text>
              <Text style={styles.contestDesc}>Most kWh saved via regenerative braking wins 500 free Supercharger km.</Text>

              {/* Live Countdown */}
              <View style={styles.countdownContainer}>
                <Text style={styles.countdownLabel}>ENDS IN</Text>
                <View style={styles.countdownDigits}>
                  {[{ val: pad(countdown.h), label: 'HRS' }, { val: pad(countdown.m), label: 'MIN' }, { val: pad(countdown.s), label: 'SEC' }].map((unit, i) => (
                    <React.Fragment key={i}>
                      {i > 0 && <Text style={styles.countdownSep}>:</Text>}
                      <View style={styles.countdownBlock}>
                        <Text style={styles.countdownNum}>{unit.val}</Text>
                        <Text style={styles.countdownUnit}>{unit.label}</Text>
                      </View>
                    </React.Fragment>
                  ))}
                </View>
              </View>

              {/* Personal Progress */}
              <View style={styles.progressSection}>
                <View style={styles.progressHeader}>
                  <Text style={styles.progressRank}>Your Rank: <Text style={{ color: Colors.primary, fontWeight: '800' }}>#14</Text></Text>
                  <Text style={styles.progressKwh}>12 / 50 kWh</Text>
                </View>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: '24%' }]} />
                </View>
              </View>

              {/* CTA */}
              <TouchableOpacity style={styles.contestCTA} activeOpacity={0.85} onPress={() => setActiveCategory('Leaderboard')}>
                <MaterialIcons name="leaderboard" size={18} color={Colors.white} />
                <Text style={styles.contestCTAText}>View Live Standings</Text>
              </TouchableOpacity>
            </View>

            {/* ── Upcoming Challenges ── */}
            <Text style={styles.sectionTitle}>Upcoming Challenges</Text>
            {[
              { id: '1', title: 'Weekday Commuter Sprint', desc: 'Save the most energy during your Mon–Fri commute.', starts: 'Starts Monday', prize: '200 km Free' },
              { id: '2', title: 'Night Owl Charger', desc: 'Most off-peak charging sessions between 11PM–6AM.', starts: 'Starts Mar 20', prize: '₹500 Voucher' },
            ].map((ch) => (
              <View key={ch.id} style={styles.upcomingCard}>
                <View style={styles.upcomingHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.upcomingTitle}>{ch.title}</Text>
                    <Text style={styles.upcomingDesc}>{ch.desc}</Text>
                  </View>
                  <View style={styles.lockCircle}>
                    <MaterialIcons name="lock" size={16} color={Colors.slate500} />
                  </View>
                </View>
                <View style={styles.upcomingFooter}>
                  <View style={styles.upcomingMeta}>
                    <MaterialIcons name="schedule" size={12} color={Colors.slate500} />
                    <Text style={styles.upcomingMetaText}>{ch.starts}</Text>
                  </View>
                  <View style={styles.upcomingPrize}>
                    <MaterialIcons name="card-giftcard" size={12} color="#FFD700" />
                    <Text style={styles.upcomingPrizeText}>{ch.prize}</Text>
                  </View>
                </View>
                <TouchableOpacity style={styles.optInBtn} activeOpacity={0.7}>
                  <MaterialIcons name="notifications-none" size={14} color={Colors.slate400} />
                  <Text style={styles.optInText}>Remind Me</Text>
                </TouchableOpacity>
              </View>
            ))}

            {/* ── Trophy Cabinet ── */}
            <Text style={styles.sectionTitle}>Your Badges</Text>
            <View style={styles.badgesRow}>
              {[
                { id: '1', icon: '🏆', label: 'First 100 km', earned: true },
                { id: '2', icon: '🌿', label: 'Eco Starter', earned: true },
                { id: '3', icon: '⚡', label: 'Power Saver', earned: true },
                { id: '4', icon: '🔥', label: '7-Day Streak', earned: false },
                { id: '5', icon: '💎', label: 'Top 10', earned: false },
              ].map((badge) => (
                <View key={badge.id} style={[styles.badgeItem, !badge.earned && { opacity: 0.3 }]}>
                  <View style={[styles.badgeCircle, badge.earned && styles.badgeCircleEarned]}>
                    <Text style={styles.badgeEmoji}>{badge.icon}</Text>
                  </View>
                  <Text style={styles.badgeLabel}>{badge.label}</Text>
                  {!badge.earned && <MaterialIcons name="lock" size={10} color={Colors.slate500} style={{ marginTop: 2 }} />}
                </View>
              ))}
            </View>
          </View>
        ) : null}

        <View style={{ height: 120 }} />
      </ScrollView>

      {/* ── Floating Action Button (Feed only) ── */}
      {activeCategory === 'Feed' && (
        <TouchableOpacity 
          style={styles.fab} 
          activeOpacity={0.85}
          onPress={() => alert('Opening new post composer...')}
        >
          <MaterialIcons name="edit" size={24} color={Colors.white} />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.black,
  },

  // ── Category Tabs ──
  categoriesRow: {
    paddingTop: 60,
    paddingBottom: Spacing.md,
    backgroundColor: Colors.black,
  },
  categoriesContent: {
    paddingHorizontal: Spacing.lg,
    gap: 8,
  },
  categoryChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#1f2937',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    marginRight: 8,
  },
  categoryChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
    ...Shadows.primaryGlow,
  },
  categoryText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.slate400,
  },
  categoryTextActive: {
    color: Colors.white,
    fontWeight: '800',
  },

  // ── Live Alerts (replaces Stories) ──
  alertsRow: {
    paddingBottom: Spacing.lg,
  },
  alertsContent: {
    paddingHorizontal: Spacing.lg,
    gap: 14,
  },
  alertItem: {
    alignItems: 'center',
    width: 72,
    gap: 3,
  },
  alertRing: {
    width: 64,
    height: 64,
    borderRadius: 32,
    padding: 3,
    borderWidth: 2.5,
  },
  alertAvatar: {
    width: '100%',
    height: '100%',
    borderRadius: 30,
  },
  alertName: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.white,
  },
  alertLabel: {
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.3,
  },

  // ── Feed Posts (WCAG-compliant) ──
  feed: {
    paddingHorizontal: Spacing.lg,
    gap: 20,
  },
  postCard: {
    backgroundColor: '#1a1a2e',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    overflow: 'hidden',
  },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  postAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  postAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#2a2a3e',
  },
  postAuthor: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F1F5F9', // slate-100 — bright
  },
  postCarTag: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  postCarTagText: {
    fontSize: 9,
    fontWeight: '600',
    color: Colors.slate400,
  },
  postMeta: {
    fontSize: 11,
    color: '#94A3B8', // slate-400
    marginTop: 2,
  },
  postTag: {
    color: Colors.primary,
    fontWeight: '600',
  },
  postText: {
    fontSize: 14,
    lineHeight: 22,
    color: '#E2E8F0', // slate-200 — WCAG AA compliant
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  routeHerePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    marginHorizontal: 16,
    marginBottom: 12,
    alignSelf: 'flex-start',
    ...Shadows.primaryGlow,
  },
  routeHereText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.white,
  },
  postImage: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#2a2a3e',
  },
  postActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  postActionsLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  actionCount: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.slate400,
  },

  // ── FAB ──
  fab: {
    position: 'absolute',
    bottom: 100,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.primaryGlow,
    zIndex: 100,
    elevation: 8,
  },

  // ── Leaderboard ──
  leaderboardContainer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  lbHeader: {
    marginBottom: Spacing.lg,
  },
  lbTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.white,
    marginBottom: 4,
  },
  lbSubtitle: {
    fontSize: 13,
    fontWeight: '500',
    color: Colors.slate400,
    marginBottom: 10,
  },
  countdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(10,132,255,0.08)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: 'rgba(10,132,255,0.2)',
  },
  countdownText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.slate300,
  },
  leaderboardListWrapper: {
    backgroundColor: '#1a1a2e',
    borderRadius: 20,
    ...Shadows.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    overflow: 'hidden',
    paddingVertical: 6,
  },
  leaderboardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.04)',
  },
  rankCol: {
    width: 44,
    alignItems: 'center',
  },
  medalBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.slate400,
  },
  playerInfoCol: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  playerAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#2a2a3e',
  },
  nameText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.white,
    marginBottom: 3,
  },
  carTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  carTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(255,255,255,0.06)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  carTagText: {
    fontSize: 9,
    fontWeight: '600',
    color: Colors.slate400,
    letterSpacing: 0.3,
  },
  levelBadge: {
    backgroundColor: '#FF9500',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  levelText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#000',
    letterSpacing: 0.3,
  },
  scoreCol: {
    alignItems: 'flex-end',
    minWidth: 60,
  },
  scoreValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#30D158',
  },
  scoreUnit: {
    fontSize: 9,
    fontWeight: '600',
    color: Colors.slate500,
    letterSpacing: 0.3,
  },

  // ── Pinned "You" Footer ──
  pinnedUserRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    backgroundColor: 'rgba(10,132,255,0.08)',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: 'rgba(10,132,255,0.4)',
    ...Shadows.lg,
  },
  pinnedLabel: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    position: 'absolute',
    top: -10,
    left: 16,
    zIndex: 10,
  },
  pinnedLabelText: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.white,
    letterSpacing: 1,
  },

  // ── Contests ──
  contestsContainer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  heroContest: {
    backgroundColor: '#1a1a2e',
    borderRadius: 22,
    padding: Spacing.xl,
    ...Shadows.lg,
    borderWidth: 1.5,
    borderColor: 'rgba(139,92,246,0.3)',
  },
  contestBannerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 69, 58, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 6,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.red500,
  },
  liveText: {
    color: Colors.red500,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  prizeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,215,0,0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.2)',
  },
  prizeTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFD700',
  },
  contestTitle: {
    color: Colors.white,
    fontSize: 20,
    fontWeight: '800',
    marginBottom: Spacing.sm,
  },
  contestDesc: {
    color: '#D1D5DB',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: Spacing.lg,
  },

  // Countdown
  countdownContainer: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  countdownLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.slate500,
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  countdownDigits: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  countdownBlock: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: 'center',
    minWidth: 52,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  countdownNum: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.white,
    fontVariant: ['tabular-nums'],
  },
  countdownUnit: {
    fontSize: 8,
    fontWeight: '700',
    color: Colors.slate500,
    letterSpacing: 1,
    marginTop: 2,
  },
  countdownSep: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.slate500,
  },

  // Progress
  progressSection: {
    marginBottom: Spacing.lg,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  progressRank: {
    fontSize: 13,
    fontWeight: '600',
    color: '#E2E8F0',
  },
  progressKwh: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.slate400,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: Colors.primary,
  },
  contestCTA: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    paddingVertical: 14,
    borderRadius: 14,
    ...Shadows.primaryGlow,
  },
  contestCTAText: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.white,
  },

  // Section titles
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.white,
    marginTop: Spacing.xl,
    marginBottom: 14,
  },

  // Upcoming
  upcomingCard: {
    backgroundColor: '#1a1a2e',
    borderRadius: 18,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  upcomingHeader: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 10,
  },
  upcomingTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#E2E8F0',
    marginBottom: 4,
  },
  upcomingDesc: {
    fontSize: 12,
    color: Colors.slate400,
    lineHeight: 17,
  },
  lockCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  upcomingFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  upcomingMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  upcomingMetaText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.slate500,
  },
  upcomingPrize: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  upcomingPrizeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFD700',
  },
  optInBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.06)',
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  optInText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.slate400,
  },

  // Badges
  badgesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  badgeItem: {
    alignItems: 'center',
    flex: 1,
  },
  badgeCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.08)',
    marginBottom: 6,
  },
  badgeCircleEarned: {
    borderColor: 'rgba(255,215,0,0.4)',
    backgroundColor: 'rgba(255,215,0,0.08)',
  },
  badgeEmoji: {
    fontSize: 22,
  },
  badgeLabel: {
    fontSize: 9,
    fontWeight: '600',
    color: Colors.slate400,
    textAlign: 'center',
  },

  // ── Efficiency ──
  efficiencyContainer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#1a1a2e',
    borderRadius: 20,
    padding: Spacing.xl,
    alignItems: 'center',
    ...Shadows.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  statValue: {
    fontSize: 28,
    fontWeight: '800',
    color: Colors.white,
    marginTop: Spacing.sm,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.slate400,
  },
  chartCard: {
    backgroundColor: '#1a1a2e',
    borderRadius: 20,
    padding: Spacing.xl,
    ...Shadows.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  chartTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.white,
  },
  chartToggle: {
    flexDirection: 'row',
    backgroundColor: Colors.black,
    borderRadius: 8,
    padding: 4,
  },
  chartToggleItem: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chartToggleTextActive: {
    backgroundColor: '#2a2a3e',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 6,
    fontSize: 12,
    fontWeight: '700',
    color: Colors.white,
  },
  chartToggleText: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.slate400,
  },
  mockChart: {
    height: 180,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingTop: 20,
  },
  chartBarWrapper: {
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end',
    width: 30,
  },
  chartBar: {
    width: 14,
    backgroundColor: Colors.primary,
    borderRadius: 7,
    marginBottom: Spacing.sm,
  },
  chartLabel: {
    fontSize: 12,
    color: Colors.slate400,
    fontWeight: '600',
  },

  // ── Efficiency Enhancements ──
  statIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  trendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
  },
  trendText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#30D158',
  },
  chartInsight: {
    fontSize: 12,
    lineHeight: 18,
    color: '#94A3B8',
    marginBottom: 16,
    marginTop: -8,
  },
  targetLine: {
    position: 'absolute',
    top: '40%',
    left: 0,
    right: 0,
    borderTopWidth: 1.5,
    borderTopColor: 'rgba(255,255,255,0.15)',
    borderStyle: 'dashed',
    zIndex: 10,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  targetLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.3)',
    position: 'absolute',
    top: -14,
    right: 0,
    letterSpacing: 0.5,
  },
  chartBarToday: {
    backgroundColor: '#60a5fa',
  },
  todayDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#60a5fa',
    marginTop: 4,
  },

  // ── Recent Eco-Trips ──
  tripsSection: {
    marginTop: Spacing.xl,
  },
  tripsTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.white,
    marginBottom: 14,
  },
  tripRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a2e',
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
  },
  tripIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tripInfo: {
    flex: 1,
  },
  tripDest: {
    fontSize: 14,
    fontWeight: '600',
    color: '#E2E8F0',
  },
  tripMeta: {
    fontSize: 11,
    fontWeight: '500',
    color: Colors.slate500,
    marginTop: 2,
  },
  tripSavedBadge: {
    backgroundColor: 'rgba(16,185,129,0.12)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(16,185,129,0.25)',
  },
  tripSavedText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#10b981',
  },
});
