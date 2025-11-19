import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { DollarSign, Plus, Users, CreditCard, TrendingUp, Calculator, Check, X, Receipt } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

interface TripExpense {
  id?: number;
  title: string;
  amount: number;
  currency: string;
  category: string;
  paidBy: string;
  paidByEmail: string;
  splitAmong: string[];
  splitType: string;
  customSplits?: { [email: string]: number };
  date: string;
  notes?: string;
  status: string;
}

interface ExpenseSettlement {
  id?: number;
  fromEmail: string;
  toEmail: string;
  amount: number;
  currency: string;
  status: string;
  paymentMethod?: string;
  notes?: string;
}

interface ExpenseTrackerProps {
  shareCode: string;
  members: Array<{ friendName: string; friendEmail: string }>;
}

export function ExpenseTracker({ shareCode, members }: ExpenseTrackerProps) {
  const [expenses, setExpenses] = useState<TripExpense[]>([]);
  const [settlements, setSettlements] = useState<ExpenseSettlement[]>([]);
  const [newExpense, setNewExpense] = useState<TripExpense>({
    title: '',
    amount: 0,
    currency: 'USD',
    category: 'other',
    paidBy: '',
    paidByEmail: '',
    splitAmong: [],
    splitType: 'equal',
    date: new Date().toISOString().split('T')[0],
    status: 'pending'
  });
  const [isAddingExpense, setIsAddingExpense] = useState(false);
  const [selectedTab, setSelectedTab] = useState("expenses");
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch expenses and settlements
  const { data: expenseData, isLoading } = useQuery({
    queryKey: [`/api/collaborative-trips/${shareCode}/expenses`],
    enabled: !!shareCode
  });

  // Add expense mutation
  const addExpenseMutation = useMutation({
    mutationFn: (expense: TripExpense) => 
      apiRequest(`/api/collaborative-trips/${shareCode}/expenses`, {
        method: 'POST',
        body: expense
      }),
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Expense added successfully!"
      });
      queryClient.invalidateQueries({ queryKey: [`/api/collaborative-trips/${shareCode}/expenses`] });
      setIsAddingExpense(false);
      setNewExpense({
        title: '',
        amount: 0,
        currency: 'USD',
        category: 'other',
        paidBy: '',
        paidByEmail: '',
        splitAmong: [],
        splitType: 'equal',
        date: new Date().toISOString().split('T')[0],
        status: 'pending'
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to add expense. Please try again.",
        variant: "destructive"
      });
    }
  });

  // Add settlement mutation
  const addSettlementMutation = useMutation({
    mutationFn: (settlement: ExpenseSettlement) => 
      apiRequest(`/api/collaborative-trips/${shareCode}/settlements`, {
        method: 'POST',
        body: settlement
      }),
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Settlement recorded successfully!"
      });
      queryClient.invalidateQueries({ queryKey: [`/api/collaborative-trips/${shareCode}/expenses`] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to record settlement. Please try again.",
        variant: "destructive"
      });
    }
  });

  useEffect(() => {
    if (expenseData) {
      setExpenses(expenseData.expenses || []);
      setSettlements(expenseData.settlements || []);
    }
  }, [expenseData]);

  const addExpense = () => {
    if (!newExpense.title || !newExpense.amount || !newExpense.paidByEmail) {
      toast({
        title: "Error",
        description: "Please fill in all required fields.",
        variant: "destructive"
      });
      return;
    }

    addExpenseMutation.mutate(newExpense);
  };

  const calculateSplits = () => {
    const balances: { [email: string]: number } = {};
    
    // Initialize balances for all members
    members.forEach(member => {
      balances[member.friendEmail] = 0;
    });

    // Calculate balances from expenses
    expenses.forEach(expense => {
      if (expense.splitType === 'equal') {
        const splitAmount = expense.amount / expense.splitAmong.length;
        
        // Person who paid gets credited
        balances[expense.paidByEmail] += expense.amount;
        
        // People who owe get debited
        expense.splitAmong.forEach(email => {
          balances[email] -= splitAmount;
        });
      }
    });

    // Subtract settlements
    settlements.forEach(settlement => {
      if (settlement.status === 'completed') {
        balances[settlement.fromEmail] -= settlement.amount;
        balances[settlement.toEmail] += settlement.amount;
      }
    });

    return balances;
  };

  const generateSettlements = () => {
    const balances = calculateSplits();
    const creditors: Array<{ email: string; amount: number }> = [];
    const debtors: Array<{ email: string; amount: number }> = [];

    Object.entries(balances).forEach(([email, balance]) => {
      if (balance > 0.01) {
        creditors.push({ email, amount: balance });
      } else if (balance < -0.01) {
        debtors.push({ email, amount: Math.abs(balance) });
      }
    });

    const suggestedSettlements: ExpenseSettlement[] = [];
    
    // Simple settlement algorithm
    let i = 0, j = 0;
    while (i < creditors.length && j < debtors.length) {
      const creditor = creditors[i];
      const debtor = debtors[j];
      
      const settlementAmount = Math.min(creditor.amount, debtor.amount);
      
      suggestedSettlements.push({
        fromEmail: debtor.email,
        toEmail: creditor.email,
        amount: settlementAmount,
        currency: 'USD',
        status: 'pending'
      });

      creditor.amount -= settlementAmount;
      debtor.amount -= settlementAmount;

      if (creditor.amount <= 0.01) i++;
      if (debtor.amount <= 0.01) j++;
    }

    return suggestedSettlements;
  };

  const recordSettlement = (settlement: ExpenseSettlement) => {
    addSettlementMutation.mutate(settlement);
  };

  const getExpenseIcon = (category: string) => {
    switch (category) {
      case 'accommodation': return '🏨';
      case 'food': return '🍽️';
      case 'transport': return '🚗';
      case 'activities': return '🎯';
      case 'shopping': return '🛍️';
      default: return '💰';
    }
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'accommodation': return 'bg-blue-100 text-blue-800';
      case 'food': return 'bg-green-100 text-green-800';
      case 'transport': return 'bg-purple-100 text-purple-800';
      case 'activities': return 'bg-yellow-100 text-yellow-800';
      case 'shopping': return 'bg-pink-100 text-pink-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getTotalExpenses = () => {
    return expenses.reduce((total, expense) => total + expense.amount, 0);
  };

  const getExpensesByCategory = () => {
    const categories: { [key: string]: number } = {};
    expenses.forEach(expense => {
      categories[expense.category] = (categories[expense.category] || 0) + expense.amount;
    });
    return categories;
  };

  const getMemberName = (email: string) => {
    const member = members.find(m => m.friendEmail === email);
    return member ? member.friendName : email;
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Expense Tracker</CardTitle>
          <CardDescription>Loading expenses...</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const balances = calculateSplits();
  const suggestedSettlements = generateSettlements();
  const expensesByCategory = getExpensesByCategory();

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="h-5 w-5" />
            Expense Tracker
          </CardTitle>
          <CardDescription>
            Track shared expenses and manage settlements for your trip
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <Card className="p-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-blue-500" />
                <div>
                  <p className="text-sm font-medium">Total Expenses</p>
                  <p className="text-2xl font-bold">${getTotalExpenses().toFixed(2)}</p>
                </div>
              </div>
            </Card>
            <Card className="p-4">
              <div className="flex items-center gap-2">
                <Receipt className="h-5 w-5 text-green-500" />
                <div>
                  <p className="text-sm font-medium">Total Items</p>
                  <p className="text-2xl font-bold">{expenses.length}</p>
                </div>
              </div>
            </Card>
            <Card className="p-4">
              <div className="flex items-center gap-2">
                <Calculator className="h-5 w-5 text-purple-500" />
                <div>
                  <p className="text-sm font-medium">Pending Settlements</p>
                  <p className="text-2xl font-bold">{suggestedSettlements.length}</p>
                </div>
              </div>
            </Card>
          </div>

          <Tabs value={selectedTab} onValueChange={setSelectedTab} className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="expenses">Expenses</TabsTrigger>
              <TabsTrigger value="balances">Balances</TabsTrigger>
              <TabsTrigger value="settlements">Settlements</TabsTrigger>
              <TabsTrigger value="analytics">Analytics</TabsTrigger>
            </TabsList>

            <TabsContent value="expenses">
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-lg font-medium">Trip Expenses</h3>
                  <Dialog open={isAddingExpense} onOpenChange={setIsAddingExpense}>
                    <DialogTrigger asChild>
                      <Button>
                        <Plus className="h-4 w-4 mr-2" />
                        Add Expense
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl">
                      <DialogHeader>
                        <DialogTitle>Add New Expense</DialogTitle>
                        <DialogDescription>
                          Record a new shared expense for the trip.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4">
                        <div>
                          <Label>Title</Label>
                          <Input
                            value={newExpense.title}
                            onChange={(e) => setNewExpense({...newExpense, title: e.target.value})}
                            placeholder="Dinner at restaurant"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <Label>Amount</Label>
                            <Input
                              type="number"
                              value={newExpense.amount}
                              onChange={(e) => setNewExpense({...newExpense, amount: parseFloat(e.target.value)})}
                              placeholder="0.00"
                            />
                          </div>
                          <div>
                            <Label>Currency</Label>
                            <Select value={newExpense.currency} onValueChange={(value) => setNewExpense({...newExpense, currency: value})}>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="USD">USD</SelectItem>
                                <SelectItem value="EUR">EUR</SelectItem>
                                <SelectItem value="GBP">GBP</SelectItem>
                                <SelectItem value="JPY">JPY</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <Label>Category</Label>
                            <Select value={newExpense.category} onValueChange={(value) => setNewExpense({...newExpense, category: value})}>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="accommodation">Accommodation</SelectItem>
                                <SelectItem value="food">Food & Dining</SelectItem>
                                <SelectItem value="transport">Transport</SelectItem>
                                <SelectItem value="activities">Activities</SelectItem>
                                <SelectItem value="shopping">Shopping</SelectItem>
                                <SelectItem value="other">Other</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <Label>Paid By</Label>
                            <Select value={newExpense.paidByEmail} onValueChange={(value) => {
                              const member = members.find(m => m.friendEmail === value);
                              setNewExpense({
                                ...newExpense,
                                paidByEmail: value,
                                paidBy: member ? member.friendName : ''
                              });
                            }}>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {members.map(member => (
                                  <SelectItem key={member.friendEmail} value={member.friendEmail}>
                                    {member.friendName}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        <div>
                          <Label>Split Among</Label>
                          <div className="grid grid-cols-2 gap-2 mt-2">
                            {members.map(member => (
                              <div key={member.friendEmail} className="flex items-center space-x-2">
                                <input
                                  type="checkbox"
                                  id={member.friendEmail}
                                  checked={newExpense.splitAmong.includes(member.friendEmail)}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setNewExpense({
                                        ...newExpense,
                                        splitAmong: [...newExpense.splitAmong, member.friendEmail]
                                      });
                                    } else {
                                      setNewExpense({
                                        ...newExpense,
                                        splitAmong: newExpense.splitAmong.filter(email => email !== member.friendEmail)
                                      });
                                    }
                                  }}
                                />
                                <label htmlFor={member.friendEmail} className="text-sm">
                                  {member.friendName}
                                </label>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div>
                          <Label>Date</Label>
                          <Input
                            type="date"
                            value={newExpense.date}
                            onChange={(e) => setNewExpense({...newExpense, date: e.target.value})}
                          />
                        </div>

                        <div>
                          <Label>Notes</Label>
                          <Textarea
                            value={newExpense.notes}
                            onChange={(e) => setNewExpense({...newExpense, notes: e.target.value})}
                            placeholder="Additional notes about this expense..."
                          />
                        </div>

                        <div className="flex justify-end gap-2">
                          <Button variant="outline" onClick={() => setIsAddingExpense(false)}>
                            Cancel
                          </Button>
                          <Button onClick={addExpense} disabled={addExpenseMutation.isPending}>
                            {addExpenseMutation.isPending ? 'Adding...' : 'Add Expense'}
                          </Button>
                        </div>
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>

                <div className="space-y-3">
                  {expenses.map((expense, index) => (
                    <Card key={index} className="p-4">
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-lg">{getExpenseIcon(expense.category)}</span>
                            <h4 className="font-medium">{expense.title}</h4>
                            <Badge className={getCategoryColor(expense.category)}>
                              {expense.category}
                            </Badge>
                          </div>
                          <div className="flex gap-4 text-sm text-gray-600">
                            <span className="font-medium">
                              ${expense.amount.toFixed(2)} {expense.currency}
                            </span>
                            <span>Paid by {expense.paidBy}</span>
                            <span>Split among {expense.splitAmong.length} people</span>
                            <span>{expense.date}</span>
                          </div>
                          {expense.notes && (
                            <p className="text-sm text-gray-500 mt-2">{expense.notes}</p>
                          )}
                        </div>
                      </div>
                    </Card>
                  ))}

                  {expenses.length === 0 && (
                    <div className="text-center py-8">
                      <Receipt className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                      <h3 className="text-lg font-medium text-gray-900 mb-2">No expenses yet</h3>
                      <p className="text-gray-600">Start tracking your trip expenses!</p>
                    </div>
                  )}
                </div>
              </div>
            </TabsContent>

            <TabsContent value="balances">
              <div className="space-y-4">
                <h3 className="text-lg font-medium">Current Balances</h3>
                <div className="grid gap-3">
                  {members.map(member => {
                    const balance = balances[member.friendEmail] || 0;
                    return (
                      <Card key={member.friendEmail} className="p-4">
                        <div className="flex justify-between items-center">
                          <div className="flex items-center gap-2">
                            <Users className="h-5 w-5" />
                            <span className="font-medium">{member.friendName}</span>
                          </div>
                          <div className={`font-bold ${balance > 0 ? 'text-green-600' : balance < 0 ? 'text-red-600' : 'text-gray-600'}`}>
                            {balance > 0 ? '+' : ''}${balance.toFixed(2)}
                          </div>
                        </div>
                        <div className="text-sm text-gray-500 mt-1">
                          {balance > 0 ? 'Should receive' : balance < 0 ? 'Should pay' : 'All settled'}
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </div>
            </TabsContent>

            <TabsContent value="settlements">
              <div className="space-y-4">
                <h3 className="text-lg font-medium">Suggested Settlements</h3>
                <div className="space-y-3">
                  {suggestedSettlements.map((settlement, index) => (
                    <Card key={index} className="p-4">
                      <div className="flex justify-between items-center">
                        <div>
                          <p className="font-medium">
                            {getMemberName(settlement.fromEmail)} owes {getMemberName(settlement.toEmail)}
                          </p>
                          <p className="text-2xl font-bold text-green-600">
                            ${settlement.amount.toFixed(2)}
                          </p>
                        </div>
                        <Button
                          onClick={() => recordSettlement(settlement)}
                          disabled={addSettlementMutation.isPending}
                        >
                          <Check className="h-4 w-4 mr-2" />
                          Mark as Paid
                        </Button>
                      </div>
                    </Card>
                  ))}

                  {suggestedSettlements.length === 0 && (
                    <div className="text-center py-8">
                      <Check className="h-12 w-12 mx-auto text-green-400 mb-4" />
                      <h3 className="text-lg font-medium text-gray-900 mb-2">All settled!</h3>
                      <p className="text-gray-600">No outstanding balances to settle.</p>
                    </div>
                  )}
                </div>

                <Separator />

                <div className="space-y-3">
                  <h4 className="font-medium">Settlement History</h4>
                  {settlements.map((settlement, index) => (
                    <Card key={index} className="p-4">
                      <div className="flex justify-between items-center">
                        <div>
                          <p className="font-medium">
                            {getMemberName(settlement.fromEmail)} paid {getMemberName(settlement.toEmail)}
                          </p>
                          <p className="text-lg font-bold">
                            ${settlement.amount.toFixed(2)}
                          </p>
                        </div>
                        <Badge variant="outline" className="bg-green-50 text-green-700">
                          Completed
                        </Badge>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            </TabsContent>

            <TabsContent value="analytics">
              <div className="space-y-4">
                <h3 className="text-lg font-medium">Expense Analytics</h3>
                <div className="grid gap-4">
                  <Card className="p-4">
                    <h4 className="font-medium mb-3">Expenses by Category</h4>
                    <div className="space-y-2">
                      {Object.entries(expensesByCategory).map(([category, amount]) => (
                        <div key={category} className="flex justify-between items-center">
                          <div className="flex items-center gap-2">
                            <span>{getExpenseIcon(category)}</span>
                            <span className="capitalize">{category}</span>
                          </div>
                          <span className="font-medium">${amount.toFixed(2)}</span>
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}