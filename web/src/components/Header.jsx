import { useState } from 'react';
import { Link as RouterLink, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AppBar, Avatar, Badge, Box, Button, IconButton, Menu, MenuItem, Toolbar, Tooltip, Typography } from '@mui/material';
import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlined from '@mui/icons-material/LightModeOutlined';
import ExploreOutlined from '@mui/icons-material/ExploreOutlined';
import FavoriteBorder from '@mui/icons-material/FavoriteBorder';
import { useAuth } from '../context/AuthContext';
import { useColorMode } from '../context/ColorModeContext';

export default function Header({ wishlistCount = 0 }) {
  const { user, logOut } = useAuth();
  const { mode, toggle } = useColorMode();
  const navigate = useNavigate();
  const location = useLocation();
  const [anchor, setAnchor] = useState(null);

  const handleLogout = async () => {
    setAnchor(null);
    await logOut();
    navigate('/explore');
  };

  const initial = (user?.displayName || user?.email || '?')[0].toUpperCase();
  const navSx = { '&.active': { bgcolor: 'action.selected' } };

  return (
    <AppBar position="sticky" sx={{ borderBottom: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
      <Toolbar sx={{ gap: 1 }}>
        <Typography variant="h6" component={RouterLink} to="/explore" sx={{ color: 'primary.main', textDecoration: 'none', mr: 2 }}>
          Trip Savvy
        </Typography>

        <Button component={NavLink} to="/explore" startIcon={<ExploreOutlined />} sx={navSx} color="inherit">
          Explore
        </Button>
        <Button
          component={NavLink}
          to="/wishlist"
          color="inherit"
          sx={navSx}
          startIcon={
            <Badge badgeContent={wishlistCount} color="secondary" max={99}>
              <FavoriteBorder />
            </Badge>
          }
        >
          Wishlist
        </Button>

        <Box sx={{ flexGrow: 1 }} />

        <Tooltip title={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
          <IconButton onClick={toggle} aria-label="Toggle color mode">
            {mode === 'dark' ? <LightModeOutlined /> : <DarkModeOutlined />}
          </IconButton>
        </Tooltip>
        {user ? (
          <>
            <IconButton onClick={(e) => setAnchor(e.currentTarget)} aria-label="Account menu">
              <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main', fontSize: 15 }}>{initial}</Avatar>
            </IconButton>
            <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
              <MenuItem disabled sx={{ opacity: '1 !important', fontSize: 14 }}>{user.email}</MenuItem>
              <MenuItem onClick={handleLogout}>Log out</MenuItem>
            </Menu>
          </>
        ) : (
          <>
            <Button component={RouterLink} to="/login" state={{ from: location.pathname }} color="inherit">Log in</Button>
            <Button component={RouterLink} to="/signup" state={{ from: location.pathname }} variant="contained">Sign up</Button>
          </>
        )}
      </Toolbar>
    </AppBar>
  );
}
