import { collection, doc } from 'firebase/firestore';
import { db, HOTEL_ID } from '../firebase.js';

const col = (name) => collection(db, 'hotels', HOTEL_ID, name);
const docRef = (name, id) => doc(db, 'hotels', HOTEL_ID, name, id);
const subCol = (parent, pid, name) => collection(db, 'hotels', HOTEL_ID, parent, pid, name);
const subDoc = (parent, pid, name, id) => doc(db, 'hotels', HOTEL_ID, parent, pid, name, id);

export const roomsCol = () => col('rooms');
export const roomDoc = (id) => docRef('rooms', id);

export const reservationsCol = () => col('reservations');
export const reservationDoc = (id) => docRef('reservations', id);

export const invoicesCol = () => col('invoices');
export const invoiceDoc = (id) => docRef('invoices', id);
export const invoiceLinesCol = (id) => subCol('invoices', id, 'lines');
export const invoiceLineDoc = (id, lineId) => subDoc('invoices', id, 'lines', lineId);

export const paymentsCol = () => col('payments');
export const paymentDoc = (id) => docRef('payments', id);

export const menuItemsCol = () => col('menu_items');
export const menuItemDoc = (id) => docRef('menu_items', id);

export const ordersCol = () => col('orders');
export const orderDoc = (id) => docRef('orders', id);

export const usersCol = () => col('users');
export const userDoc = (id) => docRef('users', id);

export const suppliersCol = () => col('suppliers');
export const supplierDoc = (id) => docRef('suppliers', id);

export const stockItemsCol = () => col('stock_items');
export const stockItemDoc = (id) => docRef('stock_items', id);

export const stockMovesCol = () => col('stock_moves');
export const stockMoveDoc = (id) => docRef('stock_moves', id);

export const employeesCol = () => col('employees');
export const employeeDoc = (id) => docRef('employees', id);

export const attendancesCol = () => col('attendances');
export const attendanceDoc = (id) => docRef('attendances', id);

export const payrollsCol = () => col('payrolls');
export const payrollDoc = (id) => docRef('payrolls', id);

export const maintenanceCol = () => col('maintenance_logs');
export const maintenanceDoc = (id) => docRef('maintenance_logs', id);
