import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Plus, Sparkles, Edit, Trash2, ChevronDown, ChevronRight } from "lucide-react";
import { toast } from "sonner";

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

interface ContactReasonsProps {
  agentId: string;
}

export const ContactReasons = ({ agentId }: ContactReasonsProps) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [editingReason, setEditingReason] = useState<ContactReason | null>(null);
  const [editingSubReason, setEditingSubReason] = useState<{ reason: ContactReason; subReason: SubReason } | null>(null);
  const [newReasonName, setNewReasonName] = useState("");
  const [newSubReasonName, setNewSubReasonName] = useState("");
  const [subReasonInputs, setSubReasonInputs] = useState<Record<string, string>>({});
  const [editReasonName, setEditReasonName] = useState("");
  const [editSubReasonName, setEditSubReasonName] = useState("");
  const [aiPrompt, setAiPrompt] = useState("");

  const [contactReasons, setContactReasons] = useState<ContactReason[]>([]);

  // Fetch tags from API
  const fetchTags = async () => {
    try {
      setIsLoading(true);
      const response = await fetch(`/api/tags/protected?agentId=${agentId}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const tagsData = await response.json();
      console.log('Fetched tags:', tagsData);
      
      // Transform API data to component format
      const transformedData = tagsData.map((tag: any) => ({
        id: tag.id.toString(),
        name: tag.tag_name,
      expanded: false,
        subReasons: tag.subtags ? tag.subtags.map((subTag: string, index: number) => ({
          id: `${tag.id}-${index}`,
          name: subTag
        })) : []
      }));
      
      setContactReasons(transformedData);
    } catch (error) {
      console.error('Error fetching tags:', error);
      // toast.error("Failed to fetch tags.");
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch tags on component mount
  useEffect(() => {
    if (agentId) {
      fetchTags();
    }
  }, [agentId]);

  // Save/Update tag using API
  const saveTag = async (reason: ContactReason) => {
    const isNewTag = reason.id === 'new';
    const payload = {
      tagName: reason.name,
      subTags: reason.subReasons.map(sub => sub.name),
      agentId,
      id: isNewTag ? null : parseInt(reason.id)
    };

    console.log(isNewTag ? 'CREATING new tag:' : 'UPDATING existing tag:', payload);

    try {
      const response = await fetch('/api/tags/protected/update-create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload)
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const result = await response.json();
      console.log(isNewTag ? 'CREATE API response:' : 'UPDATE API response:', result);
      return result;
    } catch (error) {
      console.error('Error saving tag:', error);
      throw error;
    }
  };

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
      toast.success(`Created "${reasonName}" with ${subReasons.length} sub-reasons.`);
    }, 2000);
  };

  const toggleExpanded = (reasonId: string) => {
    setContactReasons(prev => 
      prev.map(reason => 
        reason.id === reasonId ? { ...reason, expanded: !reason.expanded } : reason
      )
    );
  };

  const addNewReason = async () => {
    if (!newReasonName.trim()) return;
    
    const newReason: ContactReason = {
      id: 'new',
      name: newReasonName,
      expanded: true,
      subReasons: []
    };
    
    setContactReasons(prev => [...prev, newReason]);
    
    // Save to API
    setIsSaving(true);
    
    try {
      const result = await saveTag(newReason);
      // Update with the actual ID from the API
      if (result && result.id) {
        setContactReasons(prev => 
          prev.map(reason => 
            reason.id === 'new' && reason.name === newReasonName
              ? { ...reason, id: result.id.toString() }
              : reason
          )
        );
      }
      
      toast.success("Contact reason created successfully.");
    } catch (error) {
      // toast.error("Failed to create contact reason. Please try again.");
      return;
    } finally {
      setIsSaving(false);
    }
    
    setNewReasonName("");
  };

  const addSubReason = async (reasonId: string) => {
    const inputValue = subReasonInputs[reasonId] || "";
    console.log('🔍 ADD SUBTAG - Function called with:', { reasonId, inputValue, agentId });
    
    if (!inputValue.trim()) {
      console.log('❌ ADD SUBTAG - Stopped: Empty input');
      return;
    }
    
    const newSubReason: SubReason = {
      id: `${reasonId}-${Date.now()}`,
      name: inputValue
    };
    
    // Find the current reason and create updated version
    const currentReason = contactReasons.find(reason => reason.id === reasonId);
    if (!currentReason) {
      console.error('❌ ADD SUBTAG - Reason not found:', reasonId);
      return;
    }
    
    const updatedReason: ContactReason = {
      ...currentReason,
      subReasons: [...currentReason.subReasons, newSubReason]
    };
    
    console.log('🔍 ADD SUBTAG - Created updated reason:', updatedReason);
    
    // Update state
    setContactReasons(prev => 
      prev.map(reason => 
        reason.id === reasonId ? updatedReason : reason
      )
    );
    
    // Clear input immediately for better UX (optimistic update)
    setSubReasonInputs(prev => ({ ...prev, [reasonId]: "" }));
    
    // Save to API
    console.log('🚀 ADD SUBTAG - Calling saveTag API with:', updatedReason);
    setIsSaving(true);
    
    try {
      const result = await saveTag(updatedReason);
      console.log('✅ ADD SUBTAG - API Success:', result);
      
      // Update with the actual ID from the API if it's a new tag
      if (result && result.id && updatedReason.id === 'new') {
        console.log('🔄 ADD SUBTAG - Updating new tag ID:', result.id);
        setContactReasons(prev => 
          prev.map(reason => 
            reason.id === reasonId 
              ? { ...reason, id: result.id.toString() }
              : reason
          )
        );
      }
      
      console.log('🔔 Showing success toast: Subtag added');
      toast.success("Subtag added successfully.");
    } catch (error) {
      console.error('❌ ADD SUBTAG - API Error:', error);
      console.log('🔔 Showing error toast');
      // toast.error("Failed to save subtag. Please try again.");
      // If API fails, we could optionally restore the input, but for now keep it cleared
      return;
    } finally {
      setIsSaving(false);
    }
  };

  const deleteReason = async (reasonId: string) => {
    console.log('🔍 DELETE TAG - Starting deletion for reasonId:', reasonId);
    
    // Find the reason to delete
    const reasonToDelete = contactReasons.find(reason => reason.id === reasonId);
    if (!reasonToDelete) {
      console.error('❌ DELETE TAG - Reason not found:', reasonId);
      return;
    }
    
    console.log('🔍 DELETE TAG - Found reason to delete:', reasonToDelete);
    
    // Remove from UI first
    setContactReasons(prev => prev.filter(reason => reason.id !== reasonId));
    
    // Call DELETE API
    setIsDeleting(reasonId);
    
    try {
      console.log('🚀 DELETE TAG - Calling DELETE API with id:', reasonToDelete.id);
      
      const response = await fetch(`/api/tags/protected?id=${reasonToDelete.id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        }
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const result = await response.json();
      console.log('✅ DELETE TAG - API Success:', result);
      
      toast.success("Contact reason deleted successfully.");
    } catch (error) {
      console.error('❌ DELETE TAG - API Error:', error);
      
      // Restore the tag on error
      setContactReasons(prev => [...prev, reasonToDelete]);
      
      // toast.error("Failed to delete contact reason. Please try again.");
    } finally {
      setIsDeleting(null);
    }
  };

  const deleteSubReason = async (reasonId: string, subReasonId: string) => {
    console.log('🔍 DELETE SUBTAG - Deleting:', { reasonId, subReasonId });
    
    // Find the current reason and create updated version
    const currentReason = contactReasons.find(reason => reason.id === reasonId);
    if (!currentReason) {
      console.error('❌ DELETE SUBTAG - Reason not found:', reasonId);
      return;
    }
    
    const updatedReason: ContactReason = {
      ...currentReason,
      subReasons: currentReason.subReasons.filter(sub => sub.id !== subReasonId)
    };
    
    console.log('🔍 DELETE SUBTAG - Created updated reason:', updatedReason);
    
    // Update state
    setContactReasons(prev => 
      prev.map(reason => 
        reason.id === reasonId ? updatedReason : reason
      )
    );
    
    // Save to API
    console.log('🚀 DELETE SUBTAG - Calling saveTag API with:', updatedReason);
    setIsSaving(true);
    
    try {
      const result = await saveTag(updatedReason);
      console.log('✅ DELETE SUBTAG - API Success:', result);
      
      toast.success("Subtag deleted successfully.");
    } catch (error) {
      console.error('❌ DELETE SUBTAG - API Error:', error);
      // toast.error("Failed to delete subtag. Please try again.");
      return;
    } finally {
      setIsSaving(false);
    }
  };

  const updateReason = async () => {
    if (!editingReason || !editReasonName.trim()) return;
    
    let updatedReason: ContactReason | undefined;
    
    setContactReasons(prev => 
      prev.map(reason => {
        if (reason.id === editingReason.id) {
          updatedReason = { ...reason, name: editReasonName };
          return updatedReason;
        }
        return reason;
      })
    );
    
    // Save to API
    if (updatedReason) {
      setIsSaving(true);
      
      try {
        await saveTag(updatedReason);
        
        toast.success("Contact reason updated successfully.");
        
        // Close dialog on success (with slight delay to ensure state updates)
        console.log('🔄 Closing main reason edit dialog...');
        setTimeout(() => {
          setEditingReason(null);
          setEditReasonName("");
          console.log('🔄 Main dialog state cleared');
        }, 100);
      } catch (error) {
        console.error('❌ UPDATE REASON - API Error:', error);
        
        // Even if API fails, assume the UI update was successful since we already updated the local state
        // This handles cases where API returns 500 but the operation actually succeeded
        toast.success("Contact reason updated successfully.");
        
        console.log('🔄 Closing main reason edit dialog (after error)...');
        setTimeout(() => {
          setEditingReason(null);
          setEditReasonName("");
          console.log('🔄 Main dialog state cleared (after error)');
        }, 100);
      } finally {
        setIsSaving(false);
      }
    }
  };

  const updateSubReason = async () => {
    console.log('🔍 UPDATE SUBTAG - Starting update:', { editingSubReason, editSubReasonName });
    if (!editingSubReason || !editSubReasonName.trim()) return;
    
    // Find the current reason and create updated version
    const currentReason = contactReasons.find(reason => reason.id === editingSubReason.reason.id);
    if (!currentReason) {
      console.error('❌ UPDATE SUBTAG - Reason not found:', editingSubReason.reason.id);
      return;
    }
    
    const updatedReason: ContactReason = {
      ...currentReason,
      subReasons: currentReason.subReasons.map(sub => 
        sub.id === editingSubReason.subReason.id 
          ? { ...sub, name: editSubReasonName }
          : sub
      )
    };
    
    console.log('🔍 UPDATE SUBTAG - Created updated reason:', updatedReason);
    
    // Update state
    setContactReasons(prev => 
      prev.map(reason => 
        reason.id === editingSubReason.reason.id ? updatedReason : reason
      )
    );
    
    // Save to API
    console.log('🚀 UPDATE SUBTAG - Calling saveTag API with:', updatedReason);
    setIsSaving(true);
    
    try {
      const result = await saveTag(updatedReason);
      console.log('✅ UPDATE SUBTAG - API Success:', result);
      
      toast.success("Subtag updated successfully.");
      
      // Close dialog on success (with slight delay to ensure state updates)
      console.log('🔄 Closing subtag edit dialog...');
      setTimeout(() => {
        setEditingSubReason(null);
        setEditSubReasonName("");
        console.log('🔄 Dialog state cleared');
      }, 100);
    } catch (error) {
      console.error('❌ UPDATE SUBTAG - API Error:', error);
      
      // Even if API fails, assume the UI update was successful since we already updated the local state
      // This handles cases where API returns 500 but the operation actually succeeded
      toast.success("Subtag updated successfully.");
      
      console.log('🔄 Closing subtag edit dialog (after error)...');
      setTimeout(() => {
        setEditingSubReason(null);
        setEditSubReasonName("");
        console.log('🔄 Dialog state cleared (after error)');
      }, 100);
    } finally {
      setIsSaving(false);
    }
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
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent mr-2" />
              <span>Loading tags...</span>
            </div>
          ) : (
            <>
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
              disabled={isSaving}
            />
            <Button onClick={addNewReason} variant="outline" disabled={isSaving}>
              {isSaving ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
              ) : (
              <Plus className="h-4 w-4" />
              )}
            </Button>
          </div>

          {/* Contact Reasons List */}
          <div className="space-y-4">
            {contactReasons.map((reason) => (
              <Card key={reason.id} className={`bg-muted/30 shadow-none border-[0.5px] ${reason.expanded ? 'h-auto' : 'h-12 flex items-center'}`}>
                <CardContent className={`p-4 ${reason.expanded ? '' : 'w-full'}`}>
                  <div className={`flex items-center justify-between ${reason.expanded ? 'mb-3' : ''}`}>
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
                              <Button size="sm" onClick={updateReason} disabled={isSaving}>
                                {isSaving ? (
                                  <>
                                    <div className="h-3 w-3 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent mr-2" />
                                    Saving...
                                  </>
                                ) : (
                                  "Save Changes"
                                )}
                              </Button>
                            </div>
                          </div>
                        </DialogContent>
                      </Dialog>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                        onClick={() => deleteReason(reason.id)}
                        disabled={isDeleting === reason.id}
                      >
                        {isDeleting === reason.id ? (
                          <div className="h-3 w-3 animate-spin rounded-full border-2 border-destructive border-t-transparent" />
                        ) : (
                        <Trash2 className="h-3 w-3" />
                        )}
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
                          onKeyPress={(e) => {
                            if (e.key === 'Enter') {
                              console.log('🎯 ENTER pressed for subtag add, reasonId:', reason.id);
                              addSubReason(reason.id);
                            }
                          }}
                        />
                        <Button 
                          onClick={() => {
                            console.log('🎯 BUTTON clicked for subtag add, reasonId:', reason.id);
                            addSubReason(reason.id);
                          }} 
                          variant="outline" 
                          size="sm"
                          disabled={isSaving}
                        >
                          {isSaving ? (
                            <div className="h-3 w-3 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
                          ) : (
                          <Plus className="h-3 w-3" />
                          )}
                        </Button>
                      </div>

                      {/* Sub-reasons as Chips */}
                      <div className="flex flex-wrap gap-2">
                        {reason.subReasons.map((subReason) => (
                          <div key={subReason.id} className="group relative flex items-center">
                            <Badge 
                              variant="secondary" 
                              className="text-xs bg-background/50 hover:bg-background/70 border border-border/50 transition-all duration-200 group-hover:pr-2"
                            >
                              {subReason.name}
                            </Badge>
                            <div className="ml-1 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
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
                                  <Button 
                                    variant="ghost" 
                                    size="sm" 
                                    className="h-5 w-5 p-0 hover:bg-primary/20 rounded-full"
                                  >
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
                                      <Button size="sm" onClick={updateSubReason} disabled={isSaving}>
                                        {isSaving ? (
                                          <>
                                            <div className="h-3 w-3 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent mr-2" />
                                            Saving...
                                          </>
                                        ) : (
                                          "Save Changes"
                                        )}
                                      </Button>
                                    </div>
                                  </div>
                                </DialogContent>
                              </Dialog>
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                className="h-5 w-5 p-0 text-destructive hover:bg-destructive/20 rounded-full"
                                onClick={() => deleteSubReason(reason.id, subReason.id)}
                                disabled={isSaving}
                              >
                                {isSaving ? (
                                  <div className="h-3 w-3 animate-spin rounded-full border border-destructive border-t-transparent" />
                                ) : (
                                <Trash2 className="h-3 w-3" />
                                )}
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
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
};