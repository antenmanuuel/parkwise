import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { FaMapMarkerAlt, FaClock, FaPlug, FaMoneyBillWave, FaTimes, FaInfoCircle, FaExclamationTriangle, FaArrowLeft, FaCreditCard, FaPlus, FaCheck, FaCar, FaTicketAlt, FaTrash, FaChargingStation, FaFileInvoiceDollar, FaFileDownload } from "react-icons/fa";
import { AuthService, TicketService, ReservationService, PermitService, UserService, CarService, PaymentMethodService } from "../utils/api";
import CarForm from "../components/CarForm";
import { lotCode } from "../utils/lots";
import Modal from "../components/Modal";
import StripeProvider from "../components/StripeProvider";
import StripeCardElement from "../components/StripeCardElement";
// import EVChargingSimulator from '../components/EVChargingSimulator';

const StudentDashboard = ({ darkMode }) => {
  const navigate = useNavigate();

  // Check authentication on component mount
  useEffect(() => {
    if (!AuthService.isAuthenticated()) {
      navigate('/login', { state: { from: '/dashboard' } });
    } else {
      // Check if user type is student
      const currentUser = AuthService.getCurrentUser();
      if (currentUser && currentUser.userType !== 'student') {
        // Redirect to appropriate dashboard based on user type
        if (currentUser.userType === 'admin') {
          navigate('/admin-dashboard');
        } else if (currentUser.userType === 'faculty') {
          navigate('/faculty-dashboard');
        }
      }
    }
  }, [navigate]);

  // Modal state management
  const [selectedReservation, setSelectedReservation] = useState(null);
  const [selectedCitation, setSelectedCitation] = useState(null);
  const [selectedBill, setSelectedBill] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showBillingDetailsModal, setShowBillingDetailsModal] = useState(false);
  const [showCitationPaymentModal, setShowCitationPaymentModal] = useState(false);
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('credit-card');
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);

  // Cars state management
  const [cars, setCars] = useState([]);
  const [loadingCars, setLoadingCars] = useState(true);
  const [carsError, setCarsError] = useState(null);
  const [selectedCar, setSelectedCar] = useState(null);
  const [showAddCarModal, setShowAddCarModal] = useState(false);
  const [showEditCarModal, setShowEditCarModal] = useState(false);
  const [showDeleteConfirmModal, setShowDeleteConfirmModal] = useState(false);
  const [carToDelete, setCarToDelete] = useState(null);

  // Extend reservation state
  const [showExtendModal, setShowExtendModal] = useState(false);
  const [additionalHours, setAdditionalHours] = useState(1);
  const [extendingError, setExtendingError] = useState(null);

  // Credit card states
  const [hasStoredCard, setHasStoredCard] = useState(false);
  const [showAddCardForm, setShowAddCardForm] = useState(false);
  const [cardDetails, setCardDetails] = useState({
    cardNumber: '',
    cardholderName: '',
    expiryDate: '',
    cvv: ''
  });
  const [cardErrors, setCardErrors] = useState({});
  const [isAddingCard, setIsAddingCard] = useState(false);

  // State for data loading
  const [loadingTickets, setLoadingTickets] = useState(true);
  const [loadingReservations, setLoadingReservations] = useState(true);
  const [loadingPermits, setLoadingPermits] = useState(true);
  const [loadingBilling, setLoadingBilling] = useState(true);

  // State for errors
  const [ticketsError, setTicketsError] = useState(null);
  const [reservationsError, setReservationsError] = useState(null);
  const [permitsError, setPermitsError] = useState(null);
  const [billingError, setBillingError] = useState(null);

  // State for data
  const [tickets, setTickets] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [activePermits, setActivePermits] = useState([]);
  const [billingHistory, setBillingHistory] = useState([]);

  // Add saved payment methods state
  const [savedPaymentMethods, setSavedPaymentMethods] = useState([]);
  const [loadingSavedCards, setLoadingSavedCards] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(null);

  // Fetch tickets on component mount
  useEffect(() => {
    const fetchTickets = async () => {
      setLoadingTickets(true);
      try {
        const response = await TicketService.getUserTickets();
        console.log('Tickets response:', response); // Debug log
        if (response.success) {
          // The server returns an array directly, not wrapped in a tickets property
          const ticketsData = Array.isArray(response.data) ? response.data : [];
          console.log('Tickets data processed:', ticketsData);
          setTickets(ticketsData);
        } else {
          setTicketsError(response.error || 'Failed to fetch tickets');
        }
      } catch (error) {
        console.error('Error fetching tickets:', error);
        setTicketsError('An unexpected error occurred while fetching tickets');
      } finally {
        setLoadingTickets(false);
      }
    };

    fetchTickets();
  }, []);

  // Fetch reservations on component mount
  useEffect(() => {
    const fetchReservations = async () => {
      setLoadingReservations(true);
      setReservationsError(null); // Reset error on each fetch
      try {
        const response = await ReservationService.getUserReservations();
        console.log('Raw reservations response:', response);

        if (response.success) {
          // Check different possible data structures
          const reservationsData = response.data?.data?.reservations || response.data?.reservations || [];
          console.log('Extracted reservations data:', reservationsData);

          if (Array.isArray(reservationsData) && reservationsData.length > 0) {
            // Transform API data to match our component's expected format
            const formattedReservations = reservationsData.map(reservation => {
              console.log('Processing reservation:', reservation);

              // Debug the reservation's properties
              const lotInfo = reservation.lotId || {};
              console.log('Lot info:', lotInfo);
              console.log('Reservation status:', reservation.status);
              console.log('Is free reservation:', reservation.isFreeReservation);
              console.log('Free reason:', reservation.freeReason);

              // Calculate the adjusted price for time-based rules if this is a metered lot
              let adjustedPrice = reservation.totalPrice;
              const isMeteredLot = lotInfo.features?.isMetered ||
                (lotInfo.name && lotInfo.name.toLowerCase().includes('metered'));

              if (isMeteredLot && reservation.totalPrice > 0) {
                // Extract hourly rate - default to 2.50 if not set
                const hourlyRate = lotInfo.hourlyRate || 2.50;
                console.log(`Detected metered lot with hourly rate: $${hourlyRate}`);

                // Create a deep copy with all required properties for price calculation
                const calculationData = {
                  ...reservation,
                  lotId: {
                    ...lotInfo,
                    hourlyRate: hourlyRate,
                    rateType: lotInfo.rateType || 'Hourly',
                    features: {
                      ...(lotInfo.features || {}),
                      isMetered: true
                    },
                    name: lotInfo.name
                  },
                  totalPrice: reservation.totalPrice
                };

                adjustedPrice = calculateAdjustedPrice(calculationData);
                console.log(`Adjusted price for ${lotInfo.name}: $${adjustedPrice.toFixed(2)} (original: $${reservation.totalPrice.toFixed(2)})`);
              }

              // Create the formatted reservation object
              return {
                id: reservation.reservationId || reservation._id,
                lotName: lotInfo.name || 'Unknown Lot',
                spotNumber: reservation.permitType || 'Standard', // Using permitType as spotNumber
                isReserved: true,
                reservationStart: reservation.startTime,
                reservationEnd: reservation.endTime,
                isMetered: lotInfo.features?.isMetered || false,
                isEV: lotInfo.features?.isEV || false,
                status: reservation.status || 'Pending',
                originalPrice: reservation.totalPrice || 0,
                price: adjustedPrice, // Use the adjusted price
                location: lotInfo.location || { x: 0, y: 0 },
                isFreeReservation: reservation.isFreeReservation || false,
                freeReason: reservation.freeReason || '',
                lotId: lotInfo // Keep the lot data for future calculations
              };
            });

            console.log('Formatted reservations:', formattedReservations);
            setReservations(formattedReservations);
          } else {
            console.log('No reservations found in response');
            setReservations([]);
          }
        } else {
          console.error('Failed to fetch reservations:', response);
          setReservationsError(response.error || 'Failed to fetch reservations');
        }
      } catch (error) {
        console.error('Error fetching reservations:', error);
        setReservationsError(error.message || 'An unexpected error occurred while fetching reservations');
      } finally {
        setLoadingReservations(false);
      }
    };

    // Force refresh when component mounts to ensure we have the latest data
    fetchReservations();

    // Set an interval to refresh the reservations every 30 seconds
    const intervalId = setInterval(() => {
      fetchReservations();
    }, 30000);

    // Clean up interval on component unmount
    return () => clearInterval(intervalId);
  }, []);

  // Fetch permits on component mount
  useEffect(() => {
    const fetchPermits = async () => {
      setLoadingPermits(true);
      setPermitsError(null); // Reset error on each fetch
      try {
        // Use the new getUserPermits method instead
        const response = await PermitService.getUserPermits('active');
        console.log('Permits response:', response);

        if (response.success) {
          // Check different possible data structures
          const permitsData = response.permits || response.data?.permits || [];
          console.log('Extracted permits data:', permitsData);

          if (Array.isArray(permitsData) && permitsData.length > 0) {
            // Additional client-side check for expired permits
            const now = new Date();
            const validPermits = permitsData.filter(permit => {
              const endDate = new Date(permit.endDate);
              return endDate >= now;
            });

            // Transform the data to match our UI format
            const formattedPermits = validPermits.map(permit => ({
              id: permit._id || permit.id,
              type: permit.permitName || permit.permitType || 'Standard',
              lot: Array.isArray(permit.lots)
                ? permit.lots.map(lot => lot.lotName || lot.name).join(', ')
                : 'Unknown',
              validUntil: permit.endDate
                ? new Date(permit.endDate).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric'
                })
                : 'N/A',
              status: permit.status || 'Active'
            }));
            console.log('Formatted permits:', formattedPermits);
            setActivePermits(formattedPermits);
          } else {
            console.log('No permits found in response');
            setActivePermits([]);
          }
        } else {
          console.error('Failed to fetch permits:', response);
          setPermitsError(response.error || 'Failed to fetch permits');
        }
      } catch (error) {
        console.error('Error fetching permits:', error);
        setPermitsError(error.message || 'An unexpected error occurred while fetching permits');
      } finally {
        setLoadingPermits(false);
      }
    };

    fetchPermits();
  }, []);

  // Fetch cars on component mount
  useEffect(() => {
    const fetchCars = async () => {
      setLoadingCars(true);
      setCarsError(null); // Reset error on each fetch
      try {
        const response = await CarService.getUserCars();
        console.log('Cars response:', response);

        if (response.success && response.cars) {
          setCars(response.cars);
        } else {
          console.error('Failed to fetch cars:', response);
          setCarsError(response.error || 'Failed to fetch vehicles');
          setCars([]);
        }
      } catch (error) {
        console.error('Error fetching cars:', error);
        setCarsError(error.message || 'An unexpected error occurred while fetching vehicles');
        setCars([]);
      } finally {
        setLoadingCars(false);
      }
    };

    fetchCars();
  }, []);

  // Fetch billing history - We need to check how payment data is structured
  useEffect(() => {
    const fetchBillingHistory = async () => {
      setLoadingBilling(true);
      setBillingError(null);
      try {
        const response = await UserService.getBillingHistory();
        console.log('Billing history response:', response);

        if (response.success && response.data.billingHistory) {
          // Process billing history items to apply client-side pricing adjustments
          const processedBillingHistory = response.data.billingHistory.map(item => {
            let processedItem = { ...item };

            // For reservation items, apply time-based pricing rules
            if (item.type === 'reservation' && item.rawData) {
              const { isMetered, startTime, endTime, hourlyRate } = item.rawData;

              if (isMetered) {
                // Calculate adjusted price based on time constraints (7am-7pm on weekdays)
                const start = new Date(startTime);
                const end = new Date(endTime);

                // Check if it's a weekend (0 = Sunday, 6 = Saturday)
                const isWeekend = start.getDay() === 0 || start.getDay() === 6;

                if (isWeekend) {
                  // Free on weekends
                  processedItem.adjustedAmount = 0;
                  processedItem.priceInfo = "Free (weekend parking)";
                } else {
                  // Calculate billable hours (only between 7am and 7pm)
                  const startHour = start.getHours() + (start.getMinutes() / 60);
                  const endHour = end.getHours() + (end.getMinutes() / 60);

                  // Billable window is 7am to 7pm (7.0 to 19.0 in decimal hours)
                  const billableStart = Math.max(startHour, 7.0);
                  const billableEnd = Math.min(endHour, 19.0);
                  const billableHours = Math.max(0, billableEnd - billableStart);

                  // Calculate adjusted price
                  const adjustedAmount = billableHours * (hourlyRate || 2.50);
                  processedItem.adjustedAmount = adjustedAmount;

                  if (adjustedAmount < item.amount) {
                    processedItem.priceInfo = `Adjusted for time-based pricing (${billableHours.toFixed(1)} billable hours)`;
                  }
                }
              }
            }

            // For refund entries with rawData, apply time-based pricing adjustments
            if (item.type === 'refund' && item.rawData) {
              const { isMetered, startTime, endTime, hourlyRate } = item.rawData;

              if (isMetered) {
                // Calculate adjusted refund amount based on time constraints (7am-7pm on weekdays)
                const start = new Date(startTime);
                const end = new Date(endTime);

                // Check if it's a weekend (0 = Sunday, 6 = Saturday)
                const isWeekend = start.getDay() === 0 || start.getDay() === 6;

                if (isWeekend) {
                  // Free on weekends, so refund should be $0
                  processedItem.adjustedAmount = 0;
                  processedItem.priceInfo = "No refund needed (weekend parking is free)";
                } else {
                  // Calculate billable hours (only between 7am and 7pm)
                  const startHour = start.getHours() + (start.getMinutes() / 60);
                  const endHour = end.getHours() + (end.getMinutes() / 60);

                  // Billable window is 7am to 7pm (7.0 to 19.0 in decimal hours)
                  const billableStart = Math.max(startHour, 7.0);
                  const billableEnd = Math.min(endHour, 19.0);
                  const billableHours = Math.max(0, billableEnd - billableStart);

                  // Calculate adjusted refund amount (negative value for refunds)
                  const adjustedAmount = -1 * billableHours * (hourlyRate || 2.50);
                  processedItem.adjustedAmount = adjustedAmount;

                  if (Math.abs(adjustedAmount) < Math.abs(item.amount)) {
                    processedItem.priceInfo = `Adjusted refund for time-based pricing (${billableHours.toFixed(1)} billable hours)`;
                  }
                }
              }
            }

            // Format the date as YYYY-MM-DD
            processedItem.date = new Date(item.date).toISOString().split('T')[0];

            // Format amount as a currency string
            processedItem.amountDisplay = formatCurrency(processedItem.adjustedAmount !== undefined ?
              processedItem.adjustedAmount : item.amount);

            return processedItem;
          });

          setBillingHistory(processedBillingHistory);
        } else {
          setBillingError(response.error || 'Failed to fetch billing history');
          // Fallback to empty array if there's an error
          setBillingHistory([]);
        }
      } catch (error) {
        console.error('Error fetching billing history:', error);
        setBillingError(error.message || 'An unexpected error occurred');
        setBillingHistory([]);
      } finally {
        setLoadingBilling(false);
      }
    };

    fetchBillingHistory();
  }, []);

  // Fetch saved payment methods
  useEffect(() => {
    const fetchSavedPaymentMethods = async () => {
      setLoadingSavedCards(true);
      try {
        const response = await PaymentMethodService.getSavedPaymentMethods();
        console.log('Saved payment methods response:', response);
        if (response.success) {
          setSavedPaymentMethods(response.paymentMethods || []);
          // Set hasStoredCard to true if there are saved payment methods
          setHasStoredCard(response.paymentMethods.length > 0);
          // Select the default payment method if available
          const defaultMethod = response.paymentMethods.find(pm => pm.isDefault);
          if (defaultMethod) {
            setSelectedPaymentMethod(defaultMethod);
            setCardDetails({
              ...cardDetails,
              cardNumber: `**** **** **** ${defaultMethod.last4}`,
              paymentMethodId: defaultMethod.id
            });
          }
        }
      } catch (error) {
        console.error('Error fetching saved payment methods:', error);
      } finally {
        setLoadingSavedCards(false);
      }
    };

    if (AuthService.isAuthenticated()) {
      fetchSavedPaymentMethods();
    }
  }, []);

  // Calculate adjusted price for metered lots based on start and end times
  const calculateAdjustedPrice = (reservation) => {
    // If the reservation already has a set price, use that
    if (reservation.totalPrice !== undefined) {
      console.log("Calculating for reservation with totalPrice:", reservation.totalPrice);

      // Basic validation - we need start and end times
      if (!reservation.startTime || !reservation.endTime) {
        console.log("Missing start or end time, returning original price");
        return reservation.totalPrice;
      }

      // Check if we have time details available
      if (reservation.lotId) {
        // Get the date objects
        const startTime = new Date(reservation.startTime);
        const endTime = new Date(reservation.endTime);
        console.log(`Reservation time: ${startTime.toLocaleString()} to ${endTime.toLocaleString()}`);

        // Check if it's a weekend (0 = Sunday, 6 = Saturday)
        const isWeekend = startTime.getDay() === 0 || startTime.getDay() === 6;
        if (isWeekend) {
          console.log("Weekend reservation - free");
          return 0; // Free on weekends
        }

        // Check if it's a metered lot
        const isMeteredLot = (reservation.lotId.features && reservation.lotId.features.isMetered) ||
          (reservation.lotId.name && reservation.lotId.name.toLowerCase().includes('metered')) ||
          reservation.isMetered;

        console.log("Is metered lot:", isMeteredLot);
        console.log("Hourly rate:", reservation.lotId.hourlyRate || 2.50);

        if (isMeteredLot) {
          // Define the billable time window (7am to 7pm = 7.0 to 19.0 hours)
          const billableStartHour = 7.0;  // 7:00 AM
          const billableEndHour = 19.0;   // 7:00 PM

          // Convert reservation times to decimal hours
          const startHour = startTime.getHours();
          const startMinute = startTime.getMinutes();
          const endHour = endTime.getHours();
          const endMinute = endTime.getMinutes();
          const startTimeDecimal = startHour + (startMinute / 60);
          const endTimeDecimal = endHour + (endMinute / 60);

          console.log(`Start time decimal: ${startTimeDecimal}, End time decimal: ${endTimeDecimal}`);
          console.log(`Billable window: ${billableStartHour} to ${billableEndHour}`);

          // Check if the reservation is entirely outside of billable hours
          if (endTimeDecimal <= billableStartHour || startTimeDecimal >= billableEndHour) {
            console.log("Reservation is entirely outside billable hours (before 7AM or after 7PM)");
            return 0;
          }

          // Calculate the billable hours by finding the overlap between
          // the reservation and the billable window
          const overlapStart = Math.max(startTimeDecimal, billableStartHour);
          const overlapEnd = Math.min(endTimeDecimal, billableEndHour);
          const billableHours = Math.max(0, overlapEnd - overlapStart);

          console.log(`Billable hours calculation: max(0, min(${endTimeDecimal}, ${billableEndHour}) - max(${startTimeDecimal}, ${billableStartHour}))`);
          console.log(`Billable hours: ${billableHours.toFixed(2)}`);

          // Use hourlyRate with default to 2.50 if not defined
          const hourlyRate = reservation.lotId.hourlyRate || 2.50;

          console.log(`Metered lot reservation: ${billableHours.toFixed(1)} billable hours (7am-7pm only) at $${hourlyRate}/hour`);

          // Calculate the adjusted price
          const adjustedPrice = billableHours * hourlyRate;
          console.log(`Adjusted price: ${adjustedPrice.toFixed(2)}`);
          return adjustedPrice;
        }
      }

      // For non-metered lots or if we can't determine, return the original price
      console.log("Not a metered lot or couldn't determine - returning original price");
      return reservation.totalPrice;
    }

    // If no price is set, return 0
    console.log("No price set, returning 0");
    return 0;
  };

  // Handle View Details button click
  const handleViewDetails = async (reservation) => {
    try {
      // Fetch reservation details from backend
      const response = await ReservationService.getReservationById(reservation.id);
      console.log('Fetched reservation details:', response);

      if (response.success && response.data) {
        // Use the detailed reservation data from backend
        const detailedReservation = response.data.data?.reservation || response.data.reservation;

        // Extract lot rate type and pricing information from the detailed data
        const rateType = detailedReservation.lotId?.rateType || null;
        const hourlyRate = detailedReservation.lotId?.hourlyRate || 2.50; // Default to $2.50 if not specified
        const semesterRate = detailedReservation.lotId?.semesterRate || 0;

        // Ensure the lotId data is complete for accurate price calculation
        const completeReservation = {
          ...detailedReservation,
          lotId: {
            ...detailedReservation.lotId,
            hourlyRate: hourlyRate,
            rateType: rateType
          }
        };

        // Calculate adjusted price for time-based rules
        const adjustedPrice = calculateAdjustedPrice(completeReservation);
        console.log(`Original price: ${detailedReservation.totalPrice}, Adjusted price: ${adjustedPrice}`);

        // Merge current data with backend data to ensure we have all fields
        setSelectedReservation({
          ...reservation,
          ...detailedReservation,
          rateType,
          hourlyRate,
          semesterRate,
          // Override the price with the adjusted price
          price: adjustedPrice,
          // Store original price for reference
          originalPrice: detailedReservation.totalPrice
        });
        setShowDetailsModal(true);
      } else {
        // If there's an error, just use the data we already have
        console.error('Error fetching reservation details:', response.error);
        setSelectedReservation(reservation);
        setShowDetailsModal(true);
      }
    } catch (error) {
      console.error('Error in handleViewDetails:', error);
      // Fallback to using current data
      setSelectedReservation(reservation);
      setShowDetailsModal(true);
    }
  };

  // Handle Cancel button click
  const handleCancelClick = (reservation) => {
    setSelectedReservation(reservation);
    setShowCancelModal(true);
  };

  // Handle Cancel Reservation submission
  const handleCancelReservation = async () => {
    try {
      // Show proper loading state
      setIsProcessingPayment(true); // Reusing this state for loading indication

      console.log('Cancelling reservation:', selectedReservation.id, 'with reason:', cancelReason);
      const response = await ReservationService.cancelReservation(selectedReservation.id, cancelReason);
      console.log('Cancellation response:', response);

      if (response.success) {
        // Update the local state with the cancelled reservation
        setReservations(prevReservations =>
          prevReservations.map(res =>
            res.id === selectedReservation.id ? { ...res, status: "cancelled" } : res
          )
        );

        // Close the modal and clear the reason
        setShowCancelModal(false);
        setCancelReason('');

        // Show appropriate success message with refund information if available
        let message = "Your reservation has been cancelled successfully.";
        if (response.data && response.data.refund) {
          const refundAmount = response.data.refund.amount.toFixed(2);
          message = `Your reservation has been cancelled successfully and a refund of $${refundAmount} has been processed.`;
        }

        setSuccessMessage(message);
        setShowSuccessMessage(true);

        // Hide success message after 5 seconds (longer for refund info)
        setTimeout(() => {
          setShowSuccessMessage(false);
        }, 5000);
      } else {
        // Show specific error message
        throw new Error(response.error || 'Failed to cancel reservation');
      }
    } catch (error) {
      console.error('Error cancelling reservation:', error);
      // Show error message
      setSuccessMessage(`Error: ${error.message || 'Failed to cancel reservation'}`);
      setShowSuccessMessage(true);

      // Hide error message after 3 seconds
      setTimeout(() => {
        setShowSuccessMessage(false);
      }, 3000);
    } finally {
      setIsProcessingPayment(false); // Stop loading state
    }
  };

  // Close all modals
  const closeAllModals = () => {
    setShowDetailsModal(false);
    setShowCancelModal(false);
    setShowBillingDetailsModal(false);
    setShowCitationPaymentModal(false);
    setShowExtendModal(false);
    setSelectedReservation(null);
    setSelectedBill(null);
    setSelectedCitation(null);
    setShowAddCardForm(false);
    setCardDetails({
      cardNumber: '',
      cardholderName: '',
      expiryDate: '',
      cvv: ''
    });
    setCardErrors({});
    setAdditionalHours(1);
    setExtendingError(null);
  };

  // Format date and time
  const formatDateTime = (dateString) => {
    const date = new Date(dateString);

    // Use NY timezone to display the exact time stored in the database
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  // Calculate reservation duration in hours
  const calculateDuration = (start, end) => {
    const startTime = new Date(start);
    const endTime = new Date(end);
    const durationMs = endTime - startTime;
    const durationHours = durationMs / (1000 * 60 * 60);
    return durationHours.toFixed(1);
  };

  // Format currency
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2
    }).format(amount);
  };

  const handleViewBillingDetails = (bill) => {
    console.log('Viewing billing details:', bill);

    // If the bill already has adjusted price info from our client calculation, use that
    if (bill.adjustedAmount !== undefined) {
      setSelectedBill({
        ...bill,
        amount: bill.adjustedAmount
      });
      setShowBillingDetailsModal(true);
      return;
    }

    // For items that don't have client-calculated adjustments, ensure we have a valid amount
    const numericAmount = typeof bill.amount === 'number' ?
      bill.amount :
      parseFloat(String(bill.amount).replace(/[^0-9.-]+/g, ''));

    setSelectedBill({
      ...bill,
      amount: isNaN(numericAmount) ? 0 : numericAmount
    });
    setShowBillingDetailsModal(true);
  };

  // Handle ticket payment
  const handlePayTicket = async (ticket) => {
    setSelectedCitation(ticket);
    setShowCitationPaymentModal(true);
  };

  // Handle credit card form submission from Stripe with save option
  const handlePaymentMethodCreated = async (paymentMethod, saveCard) => {
    try {
      // Store payment method details
      setHasStoredCard(true);
      setCardDetails({
        ...cardDetails,
        cardNumber: `**** **** **** ${paymentMethod.card.last4}`,
        paymentMethodId: paymentMethod.id
      });
      setShowAddCardForm(false);

      // If saveCard is true, save the payment method for future use
      if (saveCard) {
        const response = await PaymentMethodService.savePaymentMethod(paymentMethod.id, !savedPaymentMethods.length);
        if (response.success) {
          console.log('Payment method saved successfully');
          // Refresh the list of saved payment methods
          const pmResponse = await PaymentMethodService.getSavedPaymentMethods();
          if (pmResponse.success) {
            setSavedPaymentMethods(pmResponse.paymentMethods || []);
          }
        } else {
          console.error('Failed to save payment method:', response.error);
        }
      }

      // Process the payment with the new payment method
      await processPaymentWithMethod(paymentMethod.id);
    } catch (error) {
      console.error('Error handling payment method:', error);
      setBillingError('Failed to process payment method');
    }
  };

  // Process payment with a payment method ID
  const processPaymentWithMethod = async (paymentMethodId) => {
    setIsProcessingPayment(true);
    try {
      const response = await TicketService.payTicket(selectedCitation._id, {
        paymentMethodId
      });

      if (response.success) {
        // Update local tickets state
        setTickets(tickets.map(ticket =>
          ticket._id === selectedCitation._id
            ? { ...ticket, isPaid: true }
            : ticket
        ));

        setShowCitationPaymentModal(false);

        // If there's a receipt URL from Stripe, open it in a new tab
        if (response.paymentIntent?.receiptUrl) {
          window.open(response.paymentIntent.receiptUrl, '_blank');
        }

        setSuccessMessage("Ticket payment processed successfully!");
        setShowSuccessMessage(true);
        setTimeout(() => setShowSuccessMessage(false), 3000);
      } else {
        setBillingError(response.error);
      }
    } catch (error) {
      console.error('Payment error:', error);
      setBillingError('Failed to process payment');
    } finally {
      setIsProcessingPayment(false);
    }
  };

  // Process ticket payment (updated to delegate to processPaymentWithMethod if using card)
  const handleProcessTicketPayment = async () => {
    setIsProcessingPayment(true);
    try {
      // If using credit card and a card is stored, use stored payment method ID
      if (paymentMethod === 'credit-card' && hasStoredCard) {
        await processPaymentWithMethod(cardDetails.paymentMethodId);
        return;
      }

      // For student account payment
      const response = await TicketService.payTicket(selectedCitation._id);

      if (response.success) {
        // Update local tickets state
        setTickets(tickets.map(ticket =>
          ticket._id === selectedCitation._id
            ? { ...ticket, isPaid: true }
            : ticket
        ));

        setShowCitationPaymentModal(false);
        setSuccessMessage("Ticket payment processed successfully!");
        setShowSuccessMessage(true);
        setTimeout(() => setShowSuccessMessage(false), 3000);
      } else {
        setBillingError(response.error);
      }
    } catch (error) {
      console.error('Payment error:', error);
      setBillingError('Failed to process payment');
    } finally {
      setIsProcessingPayment(false);
    }
  };

  // Function to validate credit card form
  const validateCardForm = () => {
    const errors = {};

    // Card number validation - basic length check and numbers only
    if (!cardDetails.cardNumber.trim()) {
      errors.cardNumber = 'Card number is required';
    } else if (!/^\d{15,16}$/.test(cardDetails.cardNumber.replace(/\s/g, ''))) {
      errors.cardNumber = 'Card number must be 15-16 digits';
    }

    // Cardholder name validation
    if (!cardDetails.cardholderName.trim()) {
      errors.cardholderName = 'Cardholder name is required';
    }

    // Expiry date validation - MM/YY format
    if (!cardDetails.expiryDate.trim()) {
      errors.expiryDate = 'Expiry date is required';
    } else if (!/^\d{2}\/\d{2}$/.test(cardDetails.expiryDate)) {
      errors.expiryDate = 'Use MM/YY format';
    } else {
      // Check if card is expired
      const [month, year] = cardDetails.expiryDate.split('/');
      const expiryDate = new Date(2000 + parseInt(year), parseInt(month) - 1);
      const today = new Date();
      if (expiryDate < today) {
        errors.expiryDate = 'Card is expired';
      }
    }

    // CVV validation - 3 or 4 digits
    if (!cardDetails.cvv.trim()) {
      errors.cvv = 'CVV is required';
    } else if (!/^\d{3,4}$/.test(cardDetails.cvv)) {
      errors.cvv = 'CVV must be 3-4 digits';
    }

    setCardErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Function to handle card detail changes with formatting

  // Function to handle card form submission

  // Handle Extend Time button click
  const handleExtendClick = (reservation) => {
    setSelectedReservation(reservation);
    setShowExtendModal(true);
  };

  // Handle Extend Reservation submission
  const handleExtendReservation = async () => {
    try {
      // Show loading state
      setIsProcessingPayment(true);
      setExtendingError(null);

      console.log(`Extending reservation ${selectedReservation.id} by ${additionalHours} hours`);
      const response = await ReservationService.extendReservation(
        selectedReservation.id,
        additionalHours,
        null, // No payment method
        selectedReservation.isMetered // Pass the isMetered flag
      );
      console.log('Extension response:', response);

      if (response.success) {
        // Update the local state with the extended reservation
        const updatedReservations = reservations.map(res => {
          if (res.id === selectedReservation.id) {
            const updatedReservation = { ...res };
            // Update end time by adding hours
            const currentEndTime = new Date(res.reservationEnd);
            const newEndTime = new Date(currentEndTime.getTime() + (additionalHours * 60 * 60 * 1000));
            updatedReservation.reservationEnd = newEndTime.toISOString();
            return updatedReservation;
          }
          return res;
        });

        setReservations(updatedReservations);

        // Close the modal and reset state
        setShowExtendModal(false);
        setAdditionalHours(1);

        // Check if it's a semester rate (free extension)
        const isSemesterRate = response.data?.data?.extension?.isSemesterRate;

        // Check if it's a metered lot
        const isMetered = selectedReservation.isMetered;

        // Check if the new end time is after 7PM
        const newEndTime = new Date(new Date(selectedReservation.reservationEnd).getTime() + (additionalHours * 60 * 60 * 1000));
        const isAfter7PM = newEndTime.getHours() >= 19; // 7PM = 19:00

        // Check if current time is after 4PM (for permit holders)
        const currentTime = new Date();
        const isAfter4PM = currentTime.getHours() >= 16; // 4PM = 16:00

        // Check if the user has a valid permit for free after 4PM
        const hasFreeAfter4PMWithPermit = activePermits.length > 0 && isAfter4PM;

        // Check if the server indicated this was a free after 4PM extension
        const isFreeAfter4PMFromServer = response.data?.data?.extension?.isFreeAfter4PMWithPermit;

        // Show different success message based on rate type, metered status, and time
        let successMsg;
        if (isSemesterRate) {
          successMsg = `Your reservation has been extended by ${additionalHours} hour(s) at no additional cost.`;
        } else if (isFreeAfter4PMFromServer || hasFreeAfter4PMWithPermit) {
          successMsg = `Your reservation has been extended by ${additionalHours} hour(s) at no additional cost (free after 4PM with permit).`;
        } else if (isMetered && !isAfter7PM) {
          successMsg = `Your reservation has been extended by ${additionalHours} hour(s) with a $2.50 extension fee.`;
        } else if (isMetered && isAfter7PM) {
          successMsg = `Your reservation has been extended by ${additionalHours} hour(s) at no additional cost (after 7PM).`;
        } else {
          successMsg = `Your reservation has been extended by ${additionalHours} hour(s).`;
        }

        setSuccessMessage(successMsg);
        setShowSuccessMessage(true);

        // Hide success message after 3 seconds
        setTimeout(() => {
          setShowSuccessMessage(false);
        }, 3000);
      } else {
        throw new Error(response.error || 'Failed to extend reservation');
      }
    } catch (error) {
      console.error('Error extending reservation:', error);
      setExtendingError(error.message || 'Failed to extend reservation time');
    } finally {
      setIsProcessingPayment(false);
    }
  };

  // Handle editing a car
  const handleEditCar = (car) => {
    setSelectedCar(car);
    setShowEditCarModal(true);
  };

  // Handle deleting a car
  const handleDeleteCar = (carId) => {
    setCarToDelete(carId);
    setShowDeleteConfirmModal(true);
  };

  // Handle confirming car deletion
  const handleConfirmDeleteCar = async () => {
    if (!carToDelete) return;

    try {
      setIsProcessingPayment(true); // Reuse the loading state
      const response = await CarService.deleteCar(carToDelete);

      if (response.success) {
        // Remove the deleted car from the list
        setCars(prevCars => prevCars.filter(car => car._id !== carToDelete));

        setSuccessMessage('Vehicle deleted successfully');
        setShowSuccessMessage(true);

        // Hide success message after 3 seconds
        setTimeout(() => {
          setShowSuccessMessage(false);
        }, 3000);

        setShowDeleteConfirmModal(false);
        setCarToDelete(null);
      } else {
        console.error('Failed to delete car:', response.error);
        setCarsError(response.error);
      }
    } catch (error) {
      console.error('Error deleting car:', error);
      setCarsError(error.message || 'An unexpected error occurred');
    } finally {
      setIsProcessingPayment(false);
    }
  };

  // Handle saving a new or edited car
  const handleSaveCar = async (carData) => {
    try {
      setIsProcessingPayment(true); // Reuse the loading state

      let response;
      if (selectedCar) {
        // Update existing car
        response = await CarService.updateCar(selectedCar._id, carData);
      } else {
        // Create new car
        response = await CarService.saveCar(carData);
      }

      if (response.success) {
        // If editing, update the car in the list
        if (selectedCar) {
          setCars(prevCars => prevCars.map(car =>
            car._id === selectedCar._id ? response.car : car
          ));
          setShowEditCarModal(false);
        } else {
          // If adding, add the new car to the list
          setCars(prevCars => [...prevCars, response.car]);
          setShowAddCarModal(false);
        }

        setSuccessMessage(`Vehicle ${selectedCar ? 'updated' : 'added'} successfully`);
        setShowSuccessMessage(true);

        // Reset selected car
        setSelectedCar(null);

        // Hide success message after 3 seconds
        setTimeout(() => {
          setShowSuccessMessage(false);
        }, 3000);
      } else {
        console.error(`Failed to ${selectedCar ? 'update' : 'add'} car:`, response.error);
        setCarsError(response.error);
      }
    } catch (error) {
      console.error(`Error ${selectedCar ? 'updating' : 'adding'} car:`, error);
      setCarsError(error.message || 'An unexpected error occurred');
    } finally {
      setIsProcessingPayment(false);
    }
  };

  // Debug function to refresh ticket data
  const refreshTickets = async () => {
    setLoadingTickets(true);
    try {
      const response = await TicketService.getUserTickets();
      console.log('Fresh Tickets response:', response);
      if (response.success) {
        // The server returns an array directly, not wrapped in a tickets property
        const ticketsData = Array.isArray(response.data) ? response.data : [];
        console.log('Tickets data processed:', ticketsData);
        setTickets(ticketsData);

        // Display success message
        setSuccessMessage("Tickets refreshed successfully!");
        setShowSuccessMessage(true);
        setTimeout(() => setShowSuccessMessage(false), 3000);
      } else {
        setTicketsError(response.error || 'Failed to fetch tickets');
      }
    } catch (error) {
      console.error('Error fetching tickets:', error);
      setTicketsError('An unexpected error occurred while fetching tickets');
    } finally {
      setLoadingTickets(false);
    }
  };

  // Handle selecting a saved payment method
  const handleSelectPaymentMethod = (method) => {
    setSelectedPaymentMethod(method);
    setCardDetails({
      ...cardDetails,
      cardNumber: `**** **** **** ${method.last4}`,
      paymentMethodId: method.id
    });
  };

  // Delete a saved payment method
  const handleDeletePaymentMethod = async (methodId, event) => {
    event.stopPropagation(); // Prevent selecting the card when clicking delete
    try {
      const response = await PaymentMethodService.deletePaymentMethod(methodId);
      if (response.success) {
        // Remove the deleted method from the state
        setSavedPaymentMethods(savedPaymentMethods.filter(pm => pm.id !== methodId));

        // If the deleted method was selected, clear the selection
        if (selectedPaymentMethod && selectedPaymentMethod.id === methodId) {
          setSelectedPaymentMethod(null);
          setCardDetails({
            ...cardDetails,
            cardNumber: '',
            paymentMethodId: null
          });
        }

        // Update hasStoredCard based on remaining payment methods
        setHasStoredCard(savedPaymentMethods.length > 1);
      } else {
        console.error('Failed to delete payment method:', response.error);
      }
    } catch (error) {
      console.error('Error deleting payment method:', error);
    }
  };

  // Set a payment method as default

  // Handle billing details receipt download
  const handleDownloadReceipt = async (bill) => {
    try {
      const result = await UserService.downloadReceiptPDF(bill.id || bill._id);
      if (!result.success) {
        console.error('Error downloading receipt:', result.error);
        // Here you could add error notification UI if needed
      }
    } catch (error) {
      console.error('Error downloading receipt:', error);
    }
  };

  const t = {
    heading: darkMode ? 'text-white' : 'text-gray-900',
    body: darkMode ? 'text-gray-300' : 'text-gray-600',
    muted: darkMode ? 'text-gray-400' : 'text-gray-500',
    border: darkMode ? 'border-gray-700' : 'border-gray-200',
    divide: darkMode ? 'divide-gray-700' : 'divide-gray-200',
    surface: darkMode ? 'bg-gray-800' : 'bg-white',
    rowHover: darkMode ? 'hover:bg-gray-700/40' : 'hover:bg-gray-50',
    link: 'text-sm font-medium text-sbu hover:underline',
    action: `text-sm font-medium hover:underline ${darkMode ? 'text-gray-200' : 'text-gray-800'}`,
  };

  const currentUser = AuthService.getCurrentUser();
  const currentReservations = reservations.filter(reservation =>
    ['active', 'upcoming', 'pending'].includes(reservation.status.toLowerCase()));
  const unpaidTickets = tickets.filter(ticket => ticket && !ticket.isPaid);
  const balanceDue = unpaidTickets.reduce((total, ticket) => total + (ticket.amount || 0), 0);
  // Show permit-switch transactions together, otherwise just the latest charge
  const recentBills = billingHistory
    .filter((bill, index, self) => {
      const isPermitSwitch = bill.description.includes('Permit Switch') ||
        (bill.description.includes('Permit') &&
          self.some(b => b.description.includes('Refund') && b.description.includes('Permit Switch')));
      return isPermitSwitch || index < 3;
    })
    .slice(0, 5);

  const statusPill = (status) => (
    <span className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-medium capitalize ${t.border} ${t.body}`}>
      {status}
    </span>
  );

  const sectionHeader = (title, actions) => (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h2 className={`text-lg font-semibold ${t.heading}`}>{title}</h2>
      <div className="flex items-baseline gap-4">{actions}</div>
    </div>
  );

  const sectionState = (loading, error, emptyText, isEmpty) => {
    if (loading) return <p className={`rounded-md border px-4 py-4 text-sm ${t.border} ${t.surface} ${t.muted}`}>Loading…</p>;
    if (error) return <p className={`rounded-md border px-4 py-4 text-sm text-red-600 ${t.border} ${t.surface}`} role="alert">{error}</p>;
    if (isEmpty) return <p className={`rounded-md border px-4 py-4 text-sm ${t.border} ${t.surface} ${t.muted}`}>{emptyText}</p>;
    return null;
  };

  const btn = {
    primary: 'rounded-md bg-sbu px-4 py-2 text-sm font-medium text-white hover:bg-sbu-dark disabled:cursor-not-allowed disabled:opacity-60',
    secondary: `rounded-md border px-4 py-2 text-sm font-medium disabled:opacity-60 ${darkMode ? 'border-gray-600 text-gray-200 hover:bg-gray-700' : 'border-gray-300 text-gray-800 hover:bg-gray-50'}`,
    danger: 'rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60',
  };
  const inputClass = `w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sbu/40 ${darkMode ? 'bg-gray-900 text-white border-gray-600' : 'bg-white text-gray-900 border-gray-300'}`;

  // Label/value list used inside the pop-ups
  const detailRows = (rows) => (
    <dl className="space-y-2 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-4">
          <dt className={t.muted}>{label}</dt>
          <dd className={`text-right ${t.heading}`}>{value}</dd>
        </div>
      ))}
    </dl>
  );

  const stats = [
    { label: 'Current reservations', value: currentReservations.length, loading: loadingReservations },
    { label: 'Active permits', value: activePermits.length, loading: loadingPermits },
    { label: 'Unpaid citations', value: unpaidTickets.length, loading: loadingTickets },
    { label: 'Balance due', value: formatCurrency(balanceDue), loading: loadingTickets },
  ];

  return (
    <div className={`min-h-screen ${darkMode ? 'bg-gray-900 text-white' : 'bg-gray-50 text-gray-900'}`}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        {/* Success Message Toast */}
        {showSuccessMessage && (
          <div className={`fixed top-20 right-4 z-50 flex items-center gap-3 rounded-md border border-l-4 border-l-sbu px-4 py-3 shadow-md ${t.border} ${t.surface}`} role="status">
            <span className={`text-sm ${t.heading}`}>{successMessage}</span>
            <button className={t.muted} onClick={() => setShowSuccessMessage(false)} aria-label="Dismiss">
              <FaTimes />
            </button>
          </div>
        )}

        <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className={`text-2xl md:text-3xl font-semibold tracking-tight ${t.heading}`}>
              {currentUser?.firstName ? `Hi, ${currentUser.firstName}` : 'Dashboard'}
            </h1>
            <p className={`mt-1 ${t.body}`}>Your reservations, permits, vehicles, and payments.</p>
          </div>
          <button
            className="rounded-md bg-sbu px-4 py-2.5 text-sm font-medium text-white hover:bg-sbu-dark"
            onClick={() => navigate('/find-parking')}
          >
            Reserve parking
          </button>
        </header>

        {/* Stats strip */}
        <section className={`mb-8 grid grid-cols-2 md:grid-cols-4 rounded-md border ${t.border} ${t.surface}`}>
          {stats.map((stat, index) => (
            <div
              key={stat.label}
              className={`px-4 py-4 ${t.border} ${index % 2 === 1 ? 'border-l' : ''} ${index >= 2 ? 'border-t md:border-t-0' : ''} ${index === 2 ? 'md:border-l' : ''}`}
            >
              <p className={`text-2xl font-semibold tabular-nums ${t.heading}`}>{stat.loading ? '—' : stat.value}</p>
              <p className={`mt-0.5 text-sm ${t.muted}`}>{stat.label}</p>
            </div>
          ))}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-8 items-start">
          <div className="min-w-0 space-y-8">
            {/* Reservations */}
            <section>
              {sectionHeader('Reservations', (
                <button className={t.link} onClick={() => navigate('/past-reservations')}>History</button>
              ))}
              {sectionState(loadingReservations, reservationsError, "You don't have any current reservations.", currentReservations.length === 0) || (
                <ul className={`divide-y rounded-md border ${t.border} ${t.divide} ${t.surface}`}>
                  {currentReservations.map(reservation => (
                    <li key={reservation.id} className="flex flex-wrap items-start gap-x-4 gap-y-2 px-4 py-3">
                      <span className="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-sm bg-sbu px-1 text-xs font-bold text-white" aria-hidden="true">
                        {lotCode(reservation.lotName)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className={`flex flex-wrap items-center gap-2 text-sm font-medium ${t.heading}`}>
                          {reservation.lotName}
                          {statusPill(reservation.status)}
                        </p>
                        <p className={`text-sm ${t.body}`}>
                          {formatDateTime(reservation.reservationStart)} – {formatDateTime(reservation.reservationEnd)}
                        </p>
                        <p className={`text-xs ${t.muted}`}>
                          {[
                            `${calculateDuration(reservation.reservationStart, reservation.reservationEnd)} hr`,
                            reservation.spotNumber,
                            reservation.isMetered && 'Metered',
                            reservation.isEV && 'EV charging',
                          ].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      <div className="flex items-center gap-4 sm:pt-0.5">
                        <button className={t.action} onClick={() => handleViewDetails(reservation)}>Details</button>
                        <button className={t.action} onClick={() => handleExtendClick(reservation)}>Extend</button>
                        <button className="text-sm font-medium text-red-600 hover:underline" onClick={() => handleCancelClick(reservation)}>Cancel</button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Billing */}
            <section>
              {sectionHeader('Recent payments', (
                <button className={t.link} onClick={() => navigate('/billing')}>All billing</button>
              ))}
              {sectionState(loadingBilling, billingError, 'No payments yet.', billingHistory.length === 0) || (
                <ul className={`divide-y rounded-md border ${t.border} ${t.divide} ${t.surface}`}>
                  {recentBills.map((bill, index) => (
                    <li key={index}>
                      <button
                        className={`flex w-full items-center gap-4 px-4 py-3 text-left ${t.rowHover}`}
                        onClick={() => handleViewBillingDetails(bill)}
                      >
                        <span className="min-w-0 flex-1">
                          <span className={`block truncate text-sm font-medium ${t.heading}`}>{bill.description}</span>
                          <span className={`block text-xs ${t.muted}`}>
                            {bill.date}{bill.priceInfo ? ` · ${bill.priceInfo}` : ''}
                          </span>
                        </span>
                        <span className="shrink-0 text-right">
                          <span className={`block text-sm font-semibold tabular-nums ${bill.description.includes('Refund') ? 'text-green-700' : t.heading}`}>
                            {bill.amountDisplay}
                          </span>
                          <span className={`block text-xs capitalize ${t.muted}`}>{bill.status}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className="min-w-0 space-y-8">
            {/* Permits */}
            <section>
              {sectionHeader('Permits', (
                <button className={t.link} onClick={() => navigate('/past-permits')}>All permits</button>
              ))}
              {sectionState(loadingPermits, permitsError, "You don't have an active permit.", activePermits.length === 0) || (
                <ul className={`divide-y rounded-md border ${t.border} ${t.divide} ${t.surface}`}>
                  {activePermits.map((permit, index) => (
                    <li key={index} className="flex items-center justify-between gap-3 px-4 py-3">
                      <span>
                        <span className={`block text-sm font-medium ${t.heading}`}>{permit.type}</span>
                        <span className={`block text-xs ${t.muted}`}>Valid until {permit.validUntil}</span>
                      </span>
                      {statusPill(permit.status)}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Vehicles */}
            <section>
              {sectionHeader('Vehicles', cars.length < 2 && !loadingCars && (
                <button className={t.link} onClick={() => setShowAddCarModal(true)}>Add vehicle</button>
              ))}
              {sectionState(loadingCars, carsError, 'No vehicles yet. Add one to reserve faster.', cars.length === 0) || (
                <ul className={`divide-y rounded-md border ${t.border} ${t.divide} ${t.surface}`}>
                  {cars.map(car => (
                    <li key={car._id} className="px-4 py-3">
                      <div className="flex items-start justify-between gap-3">
                        <span className="min-w-0">
                          <span className={`block text-sm font-medium ${t.heading}`}>
                            {[car.year, car.make, car.model].filter(Boolean).join(' ')}
                          </span>
                          <span className={`block text-xs ${t.muted}`}>{[car.color, car.bodyType].filter(Boolean).join(' ')}</span>
                        </span>
                        <span className={`shrink-0 rounded border px-2 py-0.5 font-mono text-xs ${t.border} ${t.heading}`}>
                          {car.plateNumber} · {car.stateProv}
                        </span>
                      </div>
                      <div className="mt-2 flex gap-4">
                        <button className={t.action} onClick={() => handleEditCar(car)}>Edit</button>
                        <button className="text-sm font-medium text-red-600 hover:underline" onClick={() => handleDeleteCar(car._id)}>Remove</button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {cars.length >= 2 && <p className={`mt-2 text-xs ${t.muted}`}>You can save up to 2 vehicles.</p>}
            </section>

            {/* Citations */}
            <section>
              {sectionHeader('Citations', (
                <>
                  <button className={`text-sm hover:underline ${t.muted}`} onClick={refreshTickets}>Refresh</button>
                  <button className={t.link} onClick={() => navigate('/past-citations')}>All citations</button>
                </>
              ))}
              {sectionState(loadingTickets, ticketsError, 'You have no citations.', tickets.length === 0) || (
                <ul className={`divide-y rounded-md border ${t.border} ${t.divide} ${t.surface}`}>
                  {tickets.slice(0, 3).map(ticket => (
                    <li key={ticket._id} className="flex items-center justify-between gap-3 px-4 py-3">
                      <span className="min-w-0">
                        <span className={`block truncate text-sm font-medium ${t.heading}`}>{ticket.name}</span>
                        <span className={`block text-xs ${t.muted}`}>
                          {new Date(ticket.date_posted).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} · {formatCurrency(ticket.amount)}
                        </span>
                      </span>
                      {ticket.isPaid
                        ? statusPill('Paid')
                        : (
                          <button
                            onClick={() => handlePayTicket(ticket)}
                            className="shrink-0 rounded-md bg-sbu px-3 py-1.5 text-sm font-medium text-white hover:bg-sbu-dark"
                          >
                            Pay
                          </button>
                        )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </div>

      {/* View Details Modal */}
      {showDetailsModal && selectedReservation && (() => {
        const isCurrent = ['upcoming', 'active', 'pending'].includes(selectedReservation.status.toLowerCase());
        const priceChanged = selectedReservation.originalPrice !== undefined && selectedReservation.originalPrice !== selectedReservation.price;
        return (
          <Modal
            title="Reservation details"
            onClose={closeAllModals}
            darkMode={darkMode}
            footer={(
              <>
                {isCurrent && (
                  <button className={btn.danger} onClick={() => { setShowDetailsModal(false); handleCancelClick(selectedReservation); }}>
                    Cancel reservation
                  </button>
                )}
                {isCurrent && (
                  <button className={btn.secondary} onClick={() => { setShowDetailsModal(false); handleExtendClick(selectedReservation); }}>
                    Extend
                  </button>
                )}
                <button className={btn.primary} onClick={closeAllModals}>Done</button>
              </>
            )}
          >
            {detailRows([
              ['Reservation', <span className="font-mono">{selectedReservation.id}</span>],
              ['Status', statusPill(selectedReservation.status)],
              ['Lot', selectedReservation.lotName],
              ['Permit', selectedReservation.spotNumber],
              ['Arrive', formatDateTime(selectedReservation.reservationStart)],
              ['Leave', formatDateTime(selectedReservation.reservationEnd)],
              ['Duration', `${calculateDuration(selectedReservation.reservationStart, selectedReservation.reservationEnd)} hours`],
              ['Features', [selectedReservation.isMetered && 'Metered', selectedReservation.isEV && 'EV charging'].filter(Boolean).join(' · ') || 'Standard parking'],
              ['Price', (
                <span>
                  {formatCurrency(selectedReservation.price)}
                  {priceChanged && <span className={`ml-2 line-through ${t.muted}`}>{formatCurrency(selectedReservation.originalPrice)}</span>}
                </span>
              )],
            ])}
            {selectedReservation.isMetered && (
              <p className={`mt-3 text-xs ${t.muted}`}>Metered lots only charge between 7 AM and 7 PM on weekdays and are free on weekends.</p>
            )}
          </Modal>
        );
      })()}

      {/* Cancel Reservation Modal */}
      {showCancelModal && selectedReservation && (
        <Modal
          title="Cancel reservation?"
          onClose={closeAllModals}
          darkMode={darkMode}
          footer={(
            <>
              <button className={btn.secondary} onClick={closeAllModals} disabled={isProcessingPayment}>Keep reservation</button>
              <button className={btn.danger} onClick={handleCancelReservation} disabled={isProcessingPayment}>
                {isProcessingPayment ? 'Cancelling…' : 'Cancel reservation'}
              </button>
            </>
          )}
        >
          <p className={`text-sm ${t.body}`}>
            Your reservation at <span className={`font-medium ${t.heading}`}>{selectedReservation.lotName}</span> on {formatDateTime(selectedReservation.reservationStart)} will be released.
          </p>
          <p className={`mt-3 text-sm ${t.body}`}>
            Card payments for the reservation are refunded automatically. If this booking included a permit purchase, the permit stays active and isn't refunded.
          </p>
          <label htmlFor="cancel-reason" className={`mt-4 mb-1.5 block text-sm font-medium ${t.heading}`}>
            Reason <span className={`font-normal ${t.muted}`}>(optional)</span>
          </label>
          <textarea
            id="cancel-reason"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            className={inputClass}
            rows="3"
          />
        </Modal>
      )}

      {/* Extend Reservation Modal */}
      {showExtendModal && selectedReservation && (() => {
        const lot = selectedReservation.lotId || {};
        const isHourly = lot.rateType === 'Hourly';
        const hourlyRate = Number(lot.hourlyRate || 0);
        const newEnd = new Date(new Date(selectedReservation.reservationEnd).getTime() + additionalHours * 60 * 60 * 1000);
        return (
          <Modal
            title="Extend reservation"
            onClose={closeAllModals}
            darkMode={darkMode}
            footer={(
              <>
                <button className={btn.secondary} onClick={closeAllModals} disabled={isProcessingPayment}>Cancel</button>
                <button className={btn.primary} onClick={handleExtendReservation} disabled={isProcessingPayment}>
                  {isProcessingPayment ? 'Extending…' : `Extend ${additionalHours} hr`}
                </button>
              </>
            )}
          >
            <p className={`text-sm ${t.body}`}>{selectedReservation.lotName} · currently ends {formatDateTime(selectedReservation.reservationEnd)}</p>

            <label htmlFor="extend-hours" className={`mt-4 mb-1.5 block text-sm font-medium ${t.heading}`}>Additional hours</label>
            <div className={`inline-flex items-stretch rounded-md border ${t.border}`}>
              <button
                type="button"
                aria-label="One hour less"
                className={`px-3 text-lg ${t.body} ${darkMode ? 'hover:bg-gray-700' : 'hover:bg-gray-50'}`}
                onClick={() => setAdditionalHours(Math.max(1, additionalHours - 1))}
              >
                −
              </button>
              <input
                id="extend-hours"
                type="number"
                min="1"
                max="24"
                value={additionalHours}
                onChange={(e) => setAdditionalHours(Math.max(1, Math.min(24, parseInt(e.target.value) || 1)))}
                className={`w-14 border-x py-2 text-center text-sm tabular-nums focus:outline-none ${t.border} ${darkMode ? 'bg-gray-900 text-white' : 'bg-white text-gray-900'}`}
              />
              <button
                type="button"
                aria-label="One hour more"
                className={`px-3 text-lg ${t.body} ${darkMode ? 'hover:bg-gray-700' : 'hover:bg-gray-50'}`}
                onClick={() => setAdditionalHours(Math.min(24, additionalHours + 1))}
              >
                +
              </button>
            </div>

            <div className="mt-4">
              {detailRows([
                ['New end time', formatDateTime(newEnd)],
                ['Extra cost', isHourly
                  ? `${formatCurrency(additionalHours * hourlyRate)} (${additionalHours} hr × ${formatCurrency(hourlyRate)})`
                  : 'None for permit lots'],
              ])}
            </div>

            {extendingError && <p className="mt-3 text-sm text-red-600" role="alert">{extendingError}</p>}
          </Modal>
        );
      })()}

      {/* Billing Details Modal */}
      {showBillingDetailsModal && selectedBill && (() => {
        const closeBill = () => {
          setShowBillingDetailsModal(false);
          setSelectedBill(null);
        };
        const showOriginal = selectedBill.adjustedAmount !== undefined &&
          selectedBill.originalAmount !== undefined &&
          selectedBill.adjustedAmount !== selectedBill.originalAmount;
        return (
          <Modal
            title="Payment details"
            onClose={closeBill}
            darkMode={darkMode}
            footer={(
              <>
                <button className={btn.secondary} onClick={closeBill}>Close</button>
                <button className={btn.primary} onClick={() => handleDownloadReceipt(selectedBill)}>Download receipt (PDF)</button>
              </>
            )}
          >
            {detailRows([
              ['Date', new Date(selectedBill.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })],
              ['Description', selectedBill.description],
              ['Amount', (
                <span>
                  {typeof selectedBill.amount === 'number' && !isNaN(selectedBill.amount) ? formatCurrency(selectedBill.amount) : '$0.00'}
                  {showOriginal && <span className={`ml-2 line-through ${t.muted}`}>{formatCurrency(selectedBill.originalAmount)}</span>}
                </span>
              )],
              ['Status', statusPill(selectedBill.status)],
            ])}
            {showOriginal && selectedBill.adjustedAmount < selectedBill.originalAmount && (
              <p className={`mt-3 text-xs ${t.muted}`}>Reduced because metered lots only charge between 7 AM and 7 PM.</p>
            )}
          </Modal>
        );
      })()}

      {/* Citation Payment Modal */}
      {showCitationPaymentModal && selectedCitation && (
        <Modal
          title="Pay citation"
          onClose={() => setShowCitationPaymentModal(false)}
          darkMode={darkMode}
          footer={(
            <>
              <button className={btn.secondary} onClick={() => setShowCitationPaymentModal(false)}>Cancel</button>
              {(hasStoredCard || paymentMethod === 'student-account') && (
                <button className={btn.primary} onClick={handleProcessTicketPayment} disabled={isProcessingPayment}>
                  {isProcessingPayment ? 'Processing…' : `Pay ${formatCurrency(selectedCitation.amount)}`}
                </button>
              )}
            </>
          )}
        >
          {detailRows([
            ['Citation', selectedCitation.name],
            ['Issued', new Date(selectedCitation.date_posted).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })],
            ['Amount due', <span className="font-semibold">{formatCurrency(selectedCitation.amount)}</span>],
          ])}

          {billingError && <p className="mt-3 text-sm text-red-600" role="alert">{billingError}</p>}

          <fieldset className="mt-5">
            <legend className={`mb-2 text-sm font-medium ${t.heading}`}>Pay with</legend>
            <div className={`divide-y rounded-md border ${t.border} ${t.divide}`} role="radiogroup">
              {[
                {
                  value: 'credit-card',
                  label: 'Card',
                  hint: hasStoredCard && selectedPaymentMethod ? `Card ending in ${selectedPaymentMethod.last4}` : 'Add a card to pay online',
                },
                { value: 'student-account', label: 'Student account', hint: 'Added to your SOLAR student bill' },
              ].map(option => {
                const selected = paymentMethod === option.value;
                return (
                  <label
                    key={option.value}
                    className={`flex cursor-pointer items-center gap-3 border-l-2 px-4 py-3 ${selected
                      ? `border-l-sbu ${darkMode ? 'bg-gray-700/40' : 'bg-gray-50'}`
                      : 'border-l-transparent'
                      }`}
                  >
                    <input
                      type="radio"
                      name="payment-method"
                      value={option.value}
                      checked={selected}
                      onChange={() => setPaymentMethod(option.value)}
                      className="size-4 accent-sbu"
                    />
                    <span>
                      <span className={`block text-sm font-medium ${t.heading}`}>{option.label}</span>
                      <span className={`block text-xs ${t.muted}`}>{option.hint}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {paymentMethod === 'credit-card' && savedPaymentMethods.length > 0 && (
            <div className="mt-4">
              <p className={`mb-2 text-sm font-medium ${t.heading}`}>Saved cards</p>
              <ul className={`divide-y rounded-md border ${t.border} ${t.divide}`}>
                {savedPaymentMethods.map(method => {
                  const selected = selectedPaymentMethod?.id === method.id;
                  return (
                    <li key={method.id} className={`flex items-center gap-3 border-l-2 px-4 py-2.5 ${selected ? `border-l-sbu ${darkMode ? 'bg-gray-700/40' : 'bg-gray-50'}` : 'border-l-transparent'}`}>
                      <button type="button" className="flex flex-1 items-center gap-3 text-left" onClick={() => handleSelectPaymentMethod(method)}>
                        <span className={`text-sm font-medium capitalize ${t.heading}`}>{method.brand} •••• {method.last4}</span>
                        <span className={`text-xs ${t.muted}`}>{method.isDefault && 'Default · '}Exp. {method.exp_month}/{method.exp_year}</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleDeletePaymentMethod(method.id, e)}
                        className="text-xs font-medium text-red-600 hover:underline"
                      >
                        Remove
                      </button>
                    </li>
                  );
                })}
              </ul>
              <button type="button" onClick={() => setShowAddCardForm(true)} className={`mt-2 ${t.link}`}>Add a new card</button>
            </div>
          )}

          {paymentMethod === 'credit-card' && (!hasStoredCard || showAddCardForm) && (
            <div className="mt-4">
              <StripeProvider>
                <StripeCardElement
                  darkMode={darkMode}
                  onPaymentMethodCreated={handlePaymentMethodCreated}
                  buttonText="Save card and pay"
                />
              </StripeProvider>
            </div>
          )}
        </Modal>
      )}

      {/* Add Car Modal */}
      {showAddCarModal && (
        <Modal title="Add vehicle" onClose={() => setShowAddCarModal(false)} darkMode={darkMode} size="lg">
          <p className={`mb-4 text-sm ${t.body}`}>You can save up to 2 vehicles. We use them to fill in your reservations.</p>
          <CarForm
            darkMode={darkMode}
            onSubmit={handleSaveCar}
            onCancel={() => setShowAddCarModal(false)}
            isProcessing={isProcessingPayment}
          />
        </Modal>
      )}

      {/* Edit Car Modal */}
      {showEditCarModal && selectedCar && (
        <Modal
          title="Edit vehicle"
          onClose={() => {
            setShowEditCarModal(false);
            setSelectedCar(null);
          }}
          darkMode={darkMode}
          size="lg"
        >
          <CarForm
            darkMode={darkMode}
            initialData={selectedCar}
            onSubmit={handleSaveCar}
            onCancel={() => {
              setShowEditCarModal(false);
              setSelectedCar(null);
            }}
            isProcessing={isProcessingPayment}
          />
        </Modal>
      )}

      {/* Delete Car Confirmation Modal */}
      {showDeleteConfirmModal && (() => {
        const closeDelete = () => {
          setShowDeleteConfirmModal(false);
          setCarToDelete(null);
        };
        const car = cars.find(item => item._id === carToDelete);
        return (
          <Modal
            title="Remove vehicle?"
            onClose={closeDelete}
            darkMode={darkMode}
            footer={(
              <>
                <button className={btn.secondary} onClick={closeDelete} disabled={isProcessingPayment}>Keep vehicle</button>
                <button className={btn.danger} onClick={handleConfirmDeleteCar} disabled={isProcessingPayment}>
                  {isProcessingPayment ? 'Removing…' : 'Remove vehicle'}
                </button>
              </>
            )}
          >
            <p className={`text-sm ${t.body}`}>
              {car
                ? <><span className={`font-medium ${t.heading}`}>{[car.make, car.model].filter(Boolean).join(' ')} ({car.plateNumber})</span> will be removed from your account.</>
                : 'This vehicle will be removed from your account.'}
              {' '}Past reservations aren't affected.
            </p>
          </Modal>
        );
      })()}
    </div>
  );
};

export default StudentDashboard;