const dotenv = require('dotenv');
dotenv.config();

const { connectDB } = require('../config/db');
const User = require('../models/User');
const Show = require('../models/Show');
const Booking = require('../models/Booking');

const seedData = async () => {
  try {
    console.log('[Seeder] Initializing database connection...');
    await connectDB();

    console.log('[Seeder] Clearing previous sample data...');
    await Booking.deleteMany({});
    await Show.deleteMany({});
    await User.deleteMany({});

    console.log('[Seeder] Seeding Users...');
    // Create Admin User
    const adminUser = await User.create({
      name: 'System Administrator',
      email: 'admin@bookmyshow.com',
      password: 'adminPassword123',
      role: 'admin',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80'
    });

    // Create Standard User
    const regularUser = await User.create({
      name: 'Vaishali Sharma',
      email: 'user@example.com',
      password: 'userPassword123',
      role: 'user',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80'
    });

    // Create GitHub OAuth Demo User
    const githubUser = await User.create({
      name: 'GitHub Octocat',
      email: 'github.user@example.com',
      githubId: 'gh_987654321',
      role: 'user',
      avatar: 'https://avatars.githubusercontent.com/u/583231?v=4'
    });

    console.log(`[Seeder] Created 3 users (Admin, Regular User, GitHub User).`);

    console.log('[Seeder] Seeding Shows & Events...');
    const shows = [
      {
        title: 'Dune: Part Two',
        description: 'Paul Atreides unites with Chani and the Fremen while seeking revenge against the conspirators who destroyed his family.',
        category: 'Movie',
        language: 'English (IMAX 3D)',
        genre: ['Sci-Fi', 'Adventure', 'Action'],
        posterUrl: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=600&q=80',
        venue: {
          name: 'PVR Superplex IMAX',
          city: 'Bengaluru',
          screen: 'IMAX Audi 1'
        },
        showTime: new Date(Date.now() + 86400000 * 2), // 2 days from now
        ticketPrice: 450,
        totalSeats: 40,
        availableSeats: 38,
        bookedSeats: ['A1', 'A2'],
        status: 'ACTIVE',
        createdBy: adminUser._id || adminUser.id
      },
      {
        title: 'Oppenheimer',
        description: 'The story of American scientist J. Robert Oppenheimer and his role in the development of the atomic bomb.',
        category: 'Movie',
        language: 'English',
        genre: ['Biography', 'Drama', 'History'],
        posterUrl: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=600&q=80',
        venue: {
          name: 'INOX Forum South',
          city: 'Bengaluru',
          screen: 'Audi 4'
        },
        showTime: new Date(Date.now() + 86400000 * 3),
        ticketPrice: 380,
        totalSeats: 40,
        availableSeats: 40,
        bookedSeats: [],
        status: 'ACTIVE',
        createdBy: adminUser._id || adminUser.id
      },
      {
        title: 'Coldplay: Music of the Spheres Tour',
        description: 'Experience Coldplay live with spectacular visuals, guest artists, and iconic anthems in a historic stadium spectacle.',
        category: 'Concert',
        language: 'English',
        genre: ['Rock', 'Pop', 'Live Music'],
        posterUrl: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=600&q=80',
        venue: {
          name: 'DY Patil Stadium',
          city: 'Mumbai',
          screen: 'Main Arena Stage A'
        },
        showTime: new Date(Date.now() + 86400000 * 7),
        ticketPrice: 2500,
        totalSeats: 50,
        availableSeats: 48,
        bookedSeats: ['B1', 'B2'],
        status: 'ACTIVE',
        createdBy: adminUser._id || adminUser.id
      },
      {
        title: 'Arijit Singh Live Symphony',
        description: 'An unforgettable musical evening with Arijit Singh backed by an international 40-piece grand orchestra.',
        category: 'Concert',
        language: 'Hindi',
        genre: ['Bollywood', 'Classical', 'Acoustic'],
        posterUrl: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=600&q=80',
        venue: {
          name: 'Palace Grounds',
          city: 'Bengaluru',
          screen: 'Grand Lawn Stage'
        },
        showTime: new Date(Date.now() + 86400000 * 5),
        ticketPrice: 1800,
        totalSeats: 50,
        availableSeats: 50,
        bookedSeats: [],
        status: 'ACTIVE',
        createdBy: adminUser._id || adminUser.id
      },
      {
        title: 'The Lion King Musical',
        description: 'The award-winning Broadway phenomenon featuring awe-inspiring puppetry, costumes, and unforgettable Disney music.',
        category: 'Play',
        language: 'English',
        genre: ['Musical', 'Drama', 'Family'],
        posterUrl: 'https://images.unsplash.com/photo-1507676184212-d03ab07a01bf?auto=format&fit=crop&w=600&q=80',
        venue: {
          name: 'Jamshed Bhabha Theatre NCPA',
          city: 'Mumbai',
          screen: 'Main Stage'
        },
        showTime: new Date(Date.now() + 86400000 * 4),
        ticketPrice: 1200,
        totalSeats: 40,
        availableSeats: 40,
        bookedSeats: [],
        status: 'ACTIVE',
        createdBy: adminUser._id || adminUser.id
      },
      {
        title: 'India vs Australia — T20 Super Clash',
        description: 'High-voltage international cricket action under the floodlights at the iconic Chinnaswamy stadium.',
        category: 'Sports',
        language: 'Multilingual Commentary',
        genre: ['Cricket', 'T20', 'Championship'],
        posterUrl: 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=600&q=80',
        venue: {
          name: 'M. Chinnaswamy Stadium',
          city: 'Bengaluru',
          screen: 'Pavilion Stand'
        },
        showTime: new Date(Date.now() + 86400000 * 6),
        ticketPrice: 1500,
        totalSeats: 50,
        availableSeats: 50,
        bookedSeats: [],
        status: 'ACTIVE',
        createdBy: adminUser._id || adminUser.id
      }
    ];

    const createdShows = [];
    for (const showItem of shows) {
      createdShows.push(await Show.create(showItem));
    }
    console.log(`[Seeder] Created ${createdShows.length} shows across Movies, Concerts, Plays, and Sports.`);

    // Seed Sample Booking
    console.log('[Seeder] Seeding Sample Bookings...');
    await Booking.create({
      bookingReference: 'BMS-SAMPLE-001',
      user: regularUser._id || regularUser.id,
      show: createdShows[0]._id || createdShows[0].id,
      seatsBooked: ['A1', 'A2'],
      numberOfSeats: 2,
      totalAmount: 900,
      bookingStatus: 'CONFIRMED',
      paymentMethod: 'UPI',
      paymentStatus: 'PAID',
      emailNotificationSent: true
    });

    console.log('[Seeder] Seed completed successfully! 🎉');
    console.log('\n--- Default Credentials for Demonstration ---');
    console.log('Admin Account:   admin@bookmyshow.com / adminPassword123');
    console.log('User Account:    user@example.com / userPassword123');
    console.log('GitHub Demo:     Log in via "Continue with GitHub" button or /api/auth/github');
    console.log('--------------------------------------------\n');

    process.exit(0);
  } catch (error) {
    console.error('[Seeder] Error during database seed:', error);
    process.exit(1);
  }
};

seedData();
