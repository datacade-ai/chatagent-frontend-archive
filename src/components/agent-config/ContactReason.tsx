import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Plus, Sparkles, Edit, Trash2, ChevronDown, ChevronRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface SubReason {
  id: string;
  name: string;
}

interface ContactReason {
  id: string;
  name: string;
  subReasons: SubReason[];
  expanded?: boolean;
}

export const ContactReasons = () => {
  const { toast } = useToast();
  const [isGenerating, setIsGenerating] = useState(false);
  const [editingReason, setEditingReason] = useState<ContactReason | null>(null);
  const [editingSubReason, setEditingSubReason] = useState<{ reason: ContactReason; subReason: SubReason } | null>(null);
  const [newReasonName, setNewReasonName] = useState("");
  const [newSubReasonName, setNewSubReasonName] = useState("");
  const [subReasonInputs, setSubReasonInputs] = useState<Record<string, string>>({});
  const [editReasonName, setEditReasonName] = useState("");
  const [editSubReasonName, setEditSubReasonName] = useState("");
  const [aiPrompt, setAiPrompt] = useState("");

  const [contactReasons, setContactReasons] = useState<ContactReason[]>([
    {
      id: "1",
      name: "Technical Support",
      expanded: true,
      subReasons: [
        { id: "1-1", name: "Login Issues" },
        { id: "1-2", name: "Feature Not Working" },
        { id: "1-3", name: "Performance Problems" }
      ]
    },
    {
      id: "2",
      name: "Billing & Payments",
      expanded: false,
      subReasons: [
        { id: "2-1", name: "Payment Failed" },
        { id: "2-2", name: "Subscription Changes" },
        { id: "2-3", name: "Refund Request" }
      ]
    },
    {
      id: "3",
      name: "General Inquiry",
      expanded: false,
      subReasons: [
        { id: "3-1", name: "Product Information" },
        { id: "3-2", name: "Feature Request" }
      ]
    }
  ]);

  const generateAIReason = async () => {
    if (!aiPrompt.trim()) return;
    
    setIsGenerating(true);
    // Simulate AI generation based on user prompt
    setTimeout(() => {
      // Simple simulation - in real app would use AI to generate based on prompt
      const reasonName = aiPrompt.charAt(0).toUpperCase() + aiPrompt.slice(1);
      const subReasons = [
        { id: `${Date.now()}-1`, name: `${reasonName} - Basic Issue` },
        { id: `${Date.now()}-2`, name: `${reasonName} - Advanced Issue` },
        { id: `${Date.now()}-3`, name: `${reasonName} - Technical Problem` }
      ];
      
      const newReason: ContactReason = {
        id: Date.now().toString(),
        name: reasonName,
        expanded: true,
        subReasons
      };
      
      setContactReasons(prev => [...prev, newReason]);
      setAiPrompt("");
      setIsGenerating(false);
      toast({
        title: "AI Reason Generated",
        description: `Created "${reasonName}" with ${subReasons.length} sub-reasons.`
      });
    }, 2000);
  };

  const toggleExpanded = (reasonId: string) => {
    setContactReasons(prev => 
      prev.map(reason => 
        reason.id === reasonId ? { ...reason, expanded: !reason.expanded } : reason
      )
    );
  };

  const addNewReason = () => {
    if (!newReasonName.trim()) return;
    
    const newReason: ContactReason = {
      id: Date.now().toString(),
      name: newReasonName,
      expanded: true,
      subReasons: []
    };
    
    setContactReasons(prev => [...prev, newReason]);
    setNewReasonName("");
    toast({
      title: "Reason Added",
      description: "New contact reason has been added."
    });
  };

  const addSubReason = (reasonId: string) => {
    const inputValue = subReasonInputs[reasonId] || "";
    if (!inputValue.trim()) return;
    
    const newSubReason: SubReason = {
      id: `${reasonId}-${Date.now()}`,
      name: inputValue
    };
    
    setContactReasons(prev => 
      prev.map(reason => 
        reason.id === reasonId 
          ? { ...reason, subReasons: [...reason.subReasons, newSubReason] }
          : reason
      )
    );
    setSubReasonInputs(prev => ({ ...prev, [reasonId]: "" }));
    toast({
      title: "Sub-reason Added",
      description: "New sub-reason has been added."
    });
  };

  const deleteReason = (reasonId: string) => {
    setContactReasons(prev => prev.filter(reason => reason.id !== reasonId));
    toast({
      title: "Reason Deleted",
      description: "Contact reason has been deleted."
    });
  };

  const deleteSubReason = (reasonId: string, subReasonId: string) => {
    setContactReasons(prev => 
      prev.map(reason => 
        reason.id === reasonId 
          ? { ...reason, subReasons: reason.subReasons.filter(sub => sub.id !== subReasonId) }
          : reason
      )
    );
    toast({
      title: "Sub-reason Deleted",
      description: "Sub-reason has been deleted."
    });
  };

  const updateReason = () => {
    if (!editingReason || !editReasonName.trim()) return;
    
    setContactReasons(prev => 
      prev.map(reason => 
        reason.id === editingReason.id 
          ? { ...reason, name: editReasonName }
          : reason
      )
    );
    setEditingReason(null);
    setEditReasonName("");
    toast({
      title: "Reason Updated",
      description: "Contact reason has been updated."
    });
  };

  const updateSubReason = () => {
    if (!editingSubReason || !editSubReasonName.trim()) return;
    
    setContactReasons(prev => 
      prev.map(reason => 
        reason.id === editingSubReason.reason.id 
          ? { 
              ...reason, 
              subReasons: reason.subReasons.map(sub => 
                sub.id === editingSubReason.subReason.id 
                  ? { ...sub, name: editSubReasonName }
                  : sub
              )
            }
          : reason
      )
    );
    setEditingSubReason(null);
    setEditSubReasonName("");
    toast({
      title: "Sub-reason Updated",
      description: "Sub-reason has been updated."
    });
  };

  return (
    <div className="space-y-6">
      <Card className="border-none shadow-none">
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              Contact Reasons Management
            </CardTitle>
            <CardDescription>
              Configure contact reasons and sub-reasons for conversation categorization
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Generate with AI */}
          <Card className="bg-gradient-to-r from-primary/5 to-primary/10 border-primary/20">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="h-4 w-4 text-primary" />
                <span className="font-medium text-foreground">Generate with AI</span>
              </div>
              <div className="flex gap-2">
                <Input
                  placeholder="Describe your contact reason (e.g., 'Customer wants to cancel subscription')..."
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  className="bg-background/70 border-border/50 flex-1"
                  onKeyPress={(e) => e.key === 'Enter' && generateAIReason()}
                />
                <Button 
                  onClick={generateAIReason} 
                  disabled={isGenerating || !aiPrompt.trim()}
                  variant="default"
                  className="shrink-0"
                >
                  {isGenerating ? (
                    <>
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent mr-2" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4 mr-2" />
                      Generate
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Add New Reason */}
          <div className="flex gap-2">
            <Input
              placeholder="Add new contact reason..."
              value={newReasonName}
              onChange={(e) => setNewReasonName(e.target.value)}
              className="bg-background/50 border-border/50"
              onKeyPress={(e) => e.key === 'Enter' && addNewReason()}
            />
            <Button onClick={addNewReason} variant="outline">
              <Plus className="h-4 w-4" />
            </Button>
          </div>

          {/* Contact Reasons List */}
          <div className="space-y-4">
            {contactReasons.map((reason) => (
              <Card key={reason.id} className="bg-muted/30 border-border/30">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleExpanded(reason.id)}
                        className="p-1 h-6 w-6"
                      >
                        {reason.expanded ? 
                          <ChevronDown className="h-4 w-4" /> : 
                          <ChevronRight className="h-4 w-4" />
                        }
                      </Button>
                      <Badge variant="outline" className="font-medium">
                        {reason.name}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        ({reason.subReasons.length} sub-reasons)
                      </span>
                    </div>
                    <div className="flex gap-1">
                      <Dialog open={editingReason?.id === reason.id} onOpenChange={(open) => {
                        if (open) {
                          setEditingReason(reason);
                          setEditReasonName(reason.name);
                        } else {
                          setEditingReason(null);
                          setEditReasonName("");
                        }
                      }}>
                        <DialogTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                            <Edit className="h-3 w-3" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="bg-card border-border">
                          <DialogHeader>
                            <DialogTitle>Edit Contact Reason</DialogTitle>
                            <DialogDescription>
                              Modify the contact reason name
                            </DialogDescription>
                          </DialogHeader>
                          <div className="space-y-4">
                            <div>
                              <Label htmlFor="edit-reason">Reason Name</Label>
                              <Input
                                id="edit-reason"
                                value={editReasonName}
                                onChange={(e) => setEditReasonName(e.target.value)}
                                className="bg-background/50 border-border/50"
                                onKeyPress={(e) => e.key === 'Enter' && updateReason()}
                              />
                            </div>
                            <div className="flex justify-end gap-2">
                              <Button 
                                variant="outline" 
                                size="sm"
                                onClick={() => {
                                  setEditingReason(null);
                                  setEditReasonName("");
                                }}
                              >
                                Cancel
                              </Button>
                              <Button size="sm" onClick={updateReason}>Save Changes</Button>
                            </div>
                          </div>
                        </DialogContent>
                      </Dialog>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                        onClick={() => deleteReason(reason.id)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>

                  {reason.expanded && (
                    <div className="ml-6 space-y-3">
                      {/* Add Sub-reason */}
                      <div className="flex gap-2">
                        <Input
                          placeholder="Add sub-reason..."
                          value={subReasonInputs[reason.id] || ""}
                          onChange={(e) => setSubReasonInputs(prev => ({ ...prev, [reason.id]: e.target.value }))}
                          className="bg-background/50 border-border/50 text-sm"
                          onKeyPress={(e) => e.key === 'Enter' && addSubReason(reason.id)}
                        />
                        <Button 
                          onClick={() => addSubReason(reason.id)} 
                          variant="outline" 
                          size="sm"
                        >
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>

                      {/* Sub-reasons */}
                      <div className="space-y-2">
                        {reason.subReasons.map((subReason) => (
                          <div key={subReason.id} className="flex items-center justify-between bg-background/30 rounded p-2">
                            <span className="text-sm">{subReason.name}</span>
                            <div className="flex gap-1">
                              <Dialog open={editingSubReason?.subReason.id === subReason.id} onOpenChange={(open) => {
                                if (open) {
                                  setEditingSubReason({ reason, subReason });
                                  setEditSubReasonName(subReason.name);
                                } else {
                                  setEditingSubReason(null);
                                  setEditSubReasonName("");
                                }
                              }}>
                                <DialogTrigger asChild>
                                  <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                                    <Edit className="h-3 w-3" />
                                  </Button>
                                </DialogTrigger>
                                <DialogContent className="bg-card border-border">
                                  <DialogHeader>
                                    <DialogTitle>Edit Sub-reason</DialogTitle>
                                    <DialogDescription>
                                      Modify the sub-reason name
                                    </DialogDescription>
                                  </DialogHeader>
                                  <div className="space-y-4">
                                    <div>
                                      <Label htmlFor="edit-sub-reason">Sub-reason Name</Label>
                                      <Input
                                        id="edit-sub-reason"
                                        value={editSubReasonName}
                                        onChange={(e) => setEditSubReasonName(e.target.value)}
                                        className="bg-background/50 border-border/50"
                                        onKeyPress={(e) => e.key === 'Enter' && updateSubReason()}
                                      />
                                    </div>
                                    <div className="flex justify-end gap-2">
                                      <Button 
                                        variant="outline" 
                                        size="sm"
                                        onClick={() => {
                                          setEditingSubReason(null);
                                          setEditSubReasonName("");
                                        }}
                                      >
                                        Cancel
                                      </Button>
                                      <Button size="sm" onClick={updateSubReason}>Save Changes</Button>
                                    </div>
                                  </div>
                                </DialogContent>
                              </Dialog>
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                className="h-6 w-6 p-0 text-destructive hover:text-destructive"
                                onClick={() => deleteSubReason(reason.id, subReason.id)}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};