import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  MapPin, 
  Plane, 
  Users, 
  Calendar, 
  Search, 
  Target,
  Globe,
  Heart,
  ArrowRight,
  Clock,
  CheckCircle,
  Sparkles
} from "lucide-react";
import { useLocation } from "wouter";
import { TravelHeader } from "@/components/travel-header";

export default function About() {
  const [, setLocation] = useLocation();
  const [animationStep, setAnimationStep] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setAnimationStep(prev => (prev + 1) % 4);
    }, 3000);
    return () => clearInterval(timer);
  }, []);

  const features = [
    {
      icon: <MapPin className="w-6 h-6" />,
      title: "Multiple Starting Cities",
      description: "Add all your friends' locations to find destinations everyone can reach"
    },
    {
      icon: <Plane className="w-6 h-6" />,
      title: "Single Flight Focus",
      description: "Find amazing places you can all reach with just one flight"
    },
    {
      icon: <Users className="w-6 h-6" />,
      title: "Group Coordination",
      description: "Share trips with friends and track who's booking what"
    },
    {
      icon: <Calendar className="w-6 h-6" />,
      title: "Date-Driven Discovery",
      description: "Let your travel dates guide you to the perfect destination"
    }
  ];

  const steps = [
    {
      number: "01",
      title: "Add Your Cities",
      description: "Enter where you and your friends are starting from",
      icon: <MapPin className="w-8 h-8" />
    },
    {
      number: "02",
      title: "Pick Your Dates",
      description: "Choose when you want to travel",
      icon: <Calendar className="w-8 h-8" />
    },
    {
      number: "03",
      title: "Discover Destinations",
      description: "Let highFlyve find amazing places you can all reach",
      icon: <Search className="w-8 h-8" />
    },
    {
      number: "04",
      title: "Plan Together",
      description: "Share with friends and coordinate your perfect getaway",
      icon: <Users className="w-8 h-8" />
    }
  ];



  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
      <TravelHeader />
      
      {/* Hero Section */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 opacity-10"></div>
        
        {/* Animated Background Elements */}
        <div className="absolute inset-0 overflow-hidden">
          {[...Array(20)].map((_, i) => (
            <div
              key={i}
              className="absolute opacity-20"
              style={{
                left: `${Math.random() * 100}%`,
                top: `${Math.random() * 100}%`,
                animationDelay: `${Math.random() * 5}s`,
                animationDuration: `${15 + Math.random() * 10}s`
              }}
            >
              <div className="animate-bounce">
                <Plane className="w-4 h-4 text-blue-500 transform rotate-45" />
              </div>
            </div>
          ))}
        </div>

        <div className="relative max-w-6xl mx-auto px-4 py-24">
          <div className="text-center">
            <div className="inline-flex items-center space-x-2 mb-8">
              <div className="flex items-center space-x-2 bg-white/20 backdrop-blur-sm rounded-full px-6 py-3">
                <Globe className="w-6 h-6 text-blue-600" />
                <span className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                  highFlyve
                </span>
              </div>
            </div>
            
            <h1 className="text-5xl md:text-7xl font-bold mb-8 bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent">
              Find Your Perfect
              <br />
              Group Getaway
            </h1>
            
            <p className="text-xl md:text-2xl text-gray-600 mb-12 max-w-3xl mx-auto leading-relaxed">
              Born from the challenge of finding a destination where friends from different cities 
              could meet with just <strong>one flight each</strong>
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button 
                onClick={() => setLocation('/')}
                className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white px-8 py-4 text-lg rounded-full shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105"
              >
                Start Planning
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>

            </div>
          </div>
        </div>
      </div>

      {/* Story Section */}
      <div className="py-20 bg-white/50 backdrop-blur-sm">
        <div className="max-w-4xl mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-4xl md:text-5xl font-bold mb-6 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              The Story Behind highFlyve
            </h2>
            <div className="w-24 h-1 bg-gradient-to-r from-blue-600 to-purple-600 mx-auto rounded-full"></div>
          </div>
          
          <div className="space-y-8">
            <Card className="bg-white/80 backdrop-blur-sm shadow-xl border-0 transform hover:scale-105 transition-all duration-300">
              <CardContent className="p-8">
                <div className="flex items-start space-x-4">
                  <div className="flex-shrink-0 w-12 h-12 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex items-center justify-center">
                    <Heart className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-gray-900 mb-4">The Challenge</h3>
                    <p className="text-lg text-gray-600 leading-relaxed">
                      Picture this: You're scattered across different cities with your best friends. 
                      You want to plan the perfect getaway, but where do you even start? 
                      Everyone's in a different location, and you want somewhere amazing that 
                      doesn't require multiple flights or endless travel time.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white/80 backdrop-blur-sm shadow-xl border-0 transform hover:scale-105 transition-all duration-300">
              <CardContent className="p-8">
                <div className="flex items-start space-x-4">
                  <div className="flex-shrink-0 w-12 h-12 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full flex items-center justify-center">
                    <Target className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-gray-900 mb-4">The Solution</h3>
                    <p className="text-lg text-gray-600 leading-relaxed">
                      highFlyve flips the traditional travel planning process. Instead of picking 
                      a destination and figuring out how to get there, you start with where 
                      everyone is and let the magic happen. Enter your starting cities, pick your 
                      dates, and discover incredible destinations you can all reach with just one flight.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white/80 backdrop-blur-sm shadow-xl border-0 transform hover:scale-105 transition-all duration-300">
              <CardContent className="p-8">
                <div className="flex items-start space-x-4">
                  <div className="flex-shrink-0 w-12 h-12 bg-gradient-to-r from-pink-500 to-blue-500 rounded-full flex items-center justify-center">
                    <Sparkles className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-gray-900 mb-4">The Magic</h3>
                    <p className="text-lg text-gray-600 leading-relaxed">
                      The beauty is in the discovery. You might find yourself planning a weekend 
                      in Barcelona because it's perfectly reachable from London, New York, and 
                      Berlin. Or perhaps Amsterdam becomes your group's next adventure because 
                      everyone can fly there directly. Let your locations and dates guide you 
                      to unexpected and amazing destinations.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* How It Works Section */}
      <div className="py-20 bg-gradient-to-r from-blue-50 to-purple-50">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-4xl md:text-5xl font-bold mb-6 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              How highFlyve Works
            </h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Simple, smart, and designed for group travel discovery
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {steps.map((step, index) => (
              <Card 
                key={index}
                className={`bg-white/80 backdrop-blur-sm shadow-xl border-0 transform transition-all duration-700 hover:scale-105 ${
                  animationStep === index ? 'ring-4 ring-blue-400 shadow-2xl' : ''
                }`}
              >
                <CardContent className="p-8 text-center">
                  <div className="relative mb-6">
                    <div className="w-16 h-16 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex items-center justify-center mx-auto mb-4">
                      {step.icon}
                    </div>
                    <div className="absolute -top-2 -right-2 w-8 h-8 bg-gradient-to-r from-pink-500 to-blue-500 rounded-full flex items-center justify-center">
                      <span className="text-white font-bold text-sm">{step.number}</span>
                    </div>
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 mb-4">{step.title}</h3>
                  <p className="text-gray-600 leading-relaxed">{step.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="py-20 bg-white/50 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-4xl md:text-5xl font-bold mb-6 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              Why Choose highFlyve?
            </h2>
            <div className="w-24 h-1 bg-gradient-to-r from-blue-600 to-purple-600 mx-auto rounded-full"></div>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            {features.map((feature, index) => (
              <Card 
                key={index}
                className="bg-white/80 backdrop-blur-sm shadow-xl border-0 transform hover:scale-105 transition-all duration-300 group"
              >
                <CardContent className="p-8">
                  <div className="flex items-start space-x-4">
                    <div className="flex-shrink-0 w-12 h-12 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                      {feature.icon}
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-gray-900 mb-3">{feature.title}</h3>
                      <p className="text-gray-600 leading-relaxed">{feature.description}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>

      {/* Call to Action */}
      <div className="py-20 bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <h2 className="text-4xl md:text-5xl font-bold text-white mb-6">
            Ready to Find Your Perfect Group Getaway?
          </h2>
          <p className="text-xl text-white/90 mb-8 max-w-2xl mx-auto">
            Stop wondering where to go. Start with where you are and let highFlyve 
            guide you to amazing destinations you can all reach with just one flight.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button 
              onClick={() => setLocation('/')}
              className="bg-white text-blue-600 hover:bg-gray-100 px-8 py-4 text-lg rounded-full shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105"
            >
              <Plane className="w-5 h-5 mr-2" />
              Start Your Journey
            </Button>

          </div>
        </div>
      </div>
    </div>
  );
}